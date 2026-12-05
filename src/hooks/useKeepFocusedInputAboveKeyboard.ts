import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react';
import { Dimensions, Keyboard, Platform, TextInput, type HostInstance, type ScrollViewInstance } from 'react-native';
import type { FlashListRef } from '@shopify/flash-list';
import { keyboardTopInWindow } from '@/hooks/useKeyboardInset';

/**
 * What the hook needs from a scroll container: a ScrollView's ref (the screen's own,
 * the one inside `Screen`, or the native one a FlashList renders).
 */
export type KeyboardScrollContainer = Pick<ScrollViewInstance, 'scrollTo' | 'measureInWindow' | 'getInnerViewRef'>;

/** Gap kept between the focused input's bottom edge and the keyboard. */
export const INPUT_KEYBOARD_GAP = 8;

/**
 * Anything whose frame can be measured in the window and inside the scroll content:
 * a TextInput, or the visible field (a bordered row, a pill) around one.
 */
export type Measurable = Pick<HostInstance, 'measureInWindow' | 'measureLayout'>;

/**
 * Measured a tick after the keyboard event, as useKeyboardInset does: Android resizes
 * the window after keyboardDidShow; iOS reports the frame once the keyboard has finished
 * moving, and the bottom padding useKeyboardInset adds is laid out by then.
 */
const KEYBOARD_SETTLE_MS = 50;

/**
 * A scroll view can only scroll as far as its frame allows at that moment, and
 * under Android's resize the window may still be shrinking when the first scroll
 * runs, so that scroll is cut short. After each scroll the input is measured again
 * after these delays and scrolled to the freshly computed offset while it is still
 * covered; once the delays run out (three scrolls in all) the attempts stop.
 */
const CORRECTION_DELAYS_MS = [120, 300];

/** The measured frames the scroll offset is computed from. */
export type FocusedInputLayout = {
  /** The frame that must stay visible (the focused input or its field) in window coordinates (measureInWindow). */
  inputY: number;
  inputHeight: number;
  /** The scroll container's frame in window coordinates (measureInWindow). */
  scrollViewY: number;
  scrollViewHeight: number;
  /** That frame's top edge inside the scroll content (measureLayout against the content container). */
  contentY: number;
  /** The keyboard's top edge in window coordinates (the keyboard event's endCoordinates.screenY). */
  keyboardTop: number;
};

/**
 * The scroll offset that brings the focused input's bottom edge `INPUT_KEYBOARD_GAP`
 * above the keyboard, or null when the input is already clear of it (scroll nothing).
 *
 * The limit the input has to clear is the lower of the keyboard's top and the
 * container's visible bottom: under Android's adjustResize the window has already
 * shrunk to the keyboard when we measure, so the container's bottom edge is the
 * limit; on iOS the keyboard overlays the container, whose bottom padding
 * (useKeyboardInset) leaves room to scroll, so the keyboard's top is the limit.
 *
 * With the offset o, the input's window Y is scrollViewY + contentY - o; the
 * formula solves input bottom + gap = limit for o. When the input is covered the
 * result is above the current offset (the form only moves up), never below 0.
 */
export function scrollOffsetAboveKeyboard(layout: FocusedInputLayout): number | null {
  const limit = Math.min(layout.keyboardTop, layout.scrollViewY + layout.scrollViewHeight);
  if (layout.inputY + layout.inputHeight + INPUT_KEYBOARD_GAP <= limit) return null;
  return Math.max(0, layout.scrollViewY + layout.contentY + layout.inputHeight + INPUT_KEYBOARD_GAP - limit);
}

/**
 * Scrolls the scroll container by the minimum that keeps the focused text input,
or the field around it, above the soft keyboard, on every screen with a form.
 *
 * Two triggers: the keyboard showing or changing (measured once the layout has
 * settled), and the returned focus handler, because focus moving between inputs
 * while the keyboard is open fires no keyboard event. Attach the handler to every
 * TextInput's `onFocus` in the container, as `onFocus={() => handler()}`; an input
 * that sits inside a visible field (a bordered row, a pill) passes that field's ref
 * instead, because a TextInput with no height of its own measures as one text line
 * (19.8 of the 54-point note field on the phone), and it is the field the user has
 * to see. The handler remembers the field for both paths; an input that is its own
 * field passes nothing and the focused input is measured, looked up through
 * TextInput.State. Each trigger starts one sequence of attempts (see
 * CORRECTION_DELAYS_MS); the next trigger, a hiding keyboard and unmounting cancel
 * the sequence still running.
 */
export function useKeepFocusedInputAboveKeyboard(scrollRef: RefObject<KeyboardScrollContainer | null>): (field?: Measurable | null) => void {
  /** The keyboard's top edge in window coordinates; null while the keyboard is closed. */
  const keyboardTop = useRef<number | null>(null);
  /** The field around the focused input, as the focus handler was given it; null when the input is its own field. */
  const field = useRef<Measurable | null>(null);
  /** The re-measure pending after a scroll. */
  const correctionTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** The attempt sequence now running; a measure that lands from an earlier one is dropped. */
  const sequence = useRef(0);
  /** False once the effect is disposed, so a measure that lands late does not scroll. */
  const alive = useRef(true);

  /** Cancels the sequence running: its pending re-measure and any measure still in flight. */
  const cancelCorrections = useCallback(() => {
    sequence.current += 1;
    if (correctionTimer.current !== undefined) {
      clearTimeout(correctionTimer.current);
      correctionTimer.current = undefined;
    }
  }, []);

  const scrollIntoView = useCallback((top: number) => {
    cancelCorrections();
    const scroll = scrollRef.current;
    const content = scroll?.getInnerViewRef();
    if (!scroll || !content) return;
    const mySequence = sequence.current;

    /**
     * Scrolls when the frame is covered, then measures again after each delay until it
     * is clear or the delays run out. The frame is the field around the focused input
     * when the focus passed one, else the focused input; a blurred input ends the sequence.
     */
    const correct = (delays: readonly number[]): void => {
      const focused = TextInput.State.currentlyFocusedInput();
      if (!focused) return;
      const frame = field.current ?? focused;
      scroll.measureInWindow((_x, scrollViewY, _width, scrollViewHeight) => {
        frame.measureInWindow((_ix, inputY, _iw, inputHeight) => {
          frame.measureLayout(content, (_left, contentY) => {
            if (!alive.current || sequence.current !== mySequence) return;
            const limit = Math.min(top, scrollViewY + scrollViewHeight);
            const offset = scrollOffsetAboveKeyboard({ inputY, inputHeight, scrollViewY, scrollViewHeight, contentY, keyboardTop: top });
            // TEMPORARY DIAGNOSTIC (ticket 56, 2026-12-05): prints the measured frames of every
            // attempt so a phone finding can be traced to one value. Remove once the phone check passes.
            if (__DEV__) {
              console.log(
                `[keep-input] attempt ${CORRECTION_DELAYS_MS.length - delays.length + 1} target=${frame === focused ? 'input' : 'field'} inputY=${inputY} inputH=${inputHeight} scrollY=${scrollViewY} scrollH=${scrollViewHeight} contentY=${contentY} kbTop=${top} screenH=${Dimensions.get('screen').height} windowH=${Dimensions.get('window').height} limit=${limit} offset=${offset}`,
              );
            }
            if (offset === null) return;
            scroll.scrollTo({ y: offset, animated: true });
            const [delay, ...rest] = delays;
            if (delay !== undefined) {
              correctionTimer.current = setTimeout(() => {
                correctionTimer.current = undefined;
                correct(rest);
              }, delay);
            }
          });
        });
      });
    };
    correct(CORRECTION_DELAYS_MS);
  }, [cancelCorrections, scrollRef]);

  useEffect(() => {
    alive.current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardDidChangeFrame' : 'keyboardDidShow',
      (event) => {
        const top = keyboardTopInWindow(event.endCoordinates.screenY);
        // iOS also reports the frame the keyboard leaves to when it hides, at or below
        // the window's bottom edge; that is not a keyboard to clear.
        if (Platform.OS === 'ios' && top >= Dimensions.get('window').height) return;
        keyboardTop.current = top;
        if (timer) clearTimeout(timer);
        cancelCorrections();
        timer = setTimeout(() => {
          timer = undefined;
          scrollIntoView(top);
        }, KEYBOARD_SETTLE_MS);
      },
    );
    const hideSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      if (timer) clearTimeout(timer);
      cancelCorrections();
      keyboardTop.current = null;
      field.current = null;
    });
    return () => {
      alive.current = false;
      if (timer) clearTimeout(timer);
      cancelCorrections();
      showSub.remove();
      hideSub.remove();
    };
  }, [cancelCorrections, scrollIntoView]);

  // The keyboard may be open without this hook having seen its event (the screen
  // mounted under it), so fall back to the keyboard's last reported metrics.
  return useCallback((frame?: Measurable | null) => {
    field.current = frame ?? null;
    const metrics = Keyboard.metrics();
    const top = keyboardTop.current ?? (metrics ? keyboardTopInWindow(metrics.screenY) : undefined);
    if (top != null) scrollIntoView(top);
  }, [scrollIntoView]);
}

/**
 * The scroll ref a FlashList screen passes to the hook: FlashList's own ref has no
 * measuring or scrollTo, so this reads the native scroll view it renders, at the
 * moment the hook uses it.
 */
export function useFlashListScrollRef<T>(listRef: RefObject<FlashListRef<T> | null>): RefObject<KeyboardScrollContainer | null> {
  return useMemo(
    () => ({
      get current(): KeyboardScrollContainer | null {
        // The ref React Native hands out for a ScrollView is its host instance with the
        // imperative methods assigned onto it, which is what KeyboardScrollContainer describes.
        return (listRef.current?.getNativeScrollRef() ?? null) as ScrollViewInstance | null;
      },
    }),
    [listRef],
  );
}
