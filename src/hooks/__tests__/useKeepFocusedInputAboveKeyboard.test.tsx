import React, { act } from 'react';
// @ts-expect-error react-test-renderer ships no types; the test uses create and unmount only.
import { create } from 'react-test-renderer';
import { Dimensions, Keyboard, Platform, TextInput } from 'react-native';
import { INPUT_KEYBOARD_GAP, scrollOffsetAboveKeyboard, useKeepFocusedInputAboveKeyboard } from '@/hooks/useKeepFocusedInputAboveKeyboard';
import { keyboardTopInWindow } from '@/hooks/useKeyboardInset';

// A scroll view starting 100 below the top of the window, with the focused input 700
// into its content and 50 tall. The current offset is scrollViewY + contentY - inputY.
const layout = {
  scrollViewY: 100,
  scrollViewHeight: 700,
  contentY: 700,
  inputHeight: 50,
  keyboardTop: 500,
};

describe('scrollOffsetAboveKeyboard', () => {
  it('scrolls nothing when the input is already clear of the keyboard', () => {
    // offset 400: the input's bottom edge is at 450, above the keyboard at 500
    expect(scrollOffsetAboveKeyboard({ ...layout, inputY: 400 })).toBeNull();
    // clear by exactly the gap: bottom edge 492, keyboard 500
    expect(scrollOffsetAboveKeyboard({ ...layout, inputY: 442 })).toBeNull();
  });

  it('scrolls by the minimum: the input ends exactly the gap above the keyboard', () => {
    // offset 200: the input is at 600-650, behind the keyboard
    const offset = scrollOffsetAboveKeyboard({ ...layout, inputY: 600 });
    expect(offset).toBe(100 + 700 + 50 + INPUT_KEYBOARD_GAP - 500);
    // after scrolling there, the input sits at 100 + 700 - offset, so its bottom is 8 above the keyboard
    expect(100 + 700 - (offset ?? NaN) + 50).toBe(500 - INPUT_KEYBOARD_GAP);
  });

  it('moves a partly covered input only by the covered part plus the gap', () => {
    // offset 350: the input is at 450-500; its bottom edge touches the keyboard
    const offset = scrollOffsetAboveKeyboard({ ...layout, inputY: 450 });
    expect(offset).toBe(350 + INPUT_KEYBOARD_GAP);
  });

  it("uses the container's visible bottom under Android resize, when the keyboard event reports a lower top", () => {
    // the window has shrunk to the keyboard: the scroll view ends at 500, while the
    // event's screenY (560) still includes the area below it
    const offset = scrollOffsetAboveKeyboard({ ...layout, scrollViewHeight: 400, keyboardTop: 560, inputY: 470 });
    expect(offset).toBe(100 + 700 + 50 + INPUT_KEYBOARD_GAP - 500);
  });

  it('never scrolls below the top of the content', () => {
    // a bounced scroll view (offset -50) with the input still behind the keyboard
    expect(
      scrollOffsetAboveKeyboard({ scrollViewY: 100, scrollViewHeight: 1000, contentY: 0, inputY: 150, inputHeight: 50, keyboardTop: 188 }),
    ).toBe(0);
  });
});

type MeasureCallback = (x: number, y: number, width: number, height: number) => void;
type KeyboardListener = (event: { endCoordinates: { screenY: number } }) => void;

/** A mocked TextInput or field View: a test changes its frames between attempts; the mocks count the measures. */
function mockMeasurable(frame: { y: number; height: number; contentY: number }) {
  return {
    measureInWindow: jest.fn((onSuccess: MeasureCallback) => onSuccess(0, frame.y, 300, frame.height)),
    measureLayout: jest.fn((_relativeTo: unknown, onSuccess: MeasureCallback) => onSuccess(0, frame.contentY, 300, frame.height)),
  };
}

/**
 * Mounts the hook over a mocked scroll container, content view, focused input and the
 * field around it, on Android (resize mode). The frames are plain objects a test changes
 * between attempts: the mocks do not clamp scrollTo, so a test plays the clamp by
 * reporting where the scroll view's range would have left the input.
 */
function mountHook() {
  const scrollTo = jest.fn();
  /** The scroll container's window frame; its height is the full one until the window has shrunk. */
  const scrollView = { y: 100, height: 700 };
  /** The focused input's frames: where the last scroll left it, and its place in the content. */
  const input = { y: 600, height: 50, contentY: 700 };
  /** The field around the input (a bordered row), for a focus that passes it. */
  const field = { y: 690, height: 54, contentY: 690 };
  const scroll = {
    scrollTo,
    measureInWindow: (onSuccess: MeasureCallback) => onSuccess(0, scrollView.y, 390, scrollView.height),
    getInnerViewRef: () => ({}) as never,
  };
  const focusedInput = mockMeasurable(input);
  const fieldRef = mockMeasurable(field);
  jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockImplementation(() => focusedInput as never);
  const listeners: Record<string, KeyboardListener> = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, listener: KeyboardListener) => {
    listeners[event] = listener;
    return { remove: () => undefined };
  }) as never);
  (Platform as unknown as { OS: string }).OS = 'android';

  let focus = (_frame?: unknown) => undefined as void;
  function Probe() {
    const onInputFocus = useKeepFocusedInputAboveKeyboard({ current: scroll });
    focus = (frame?: unknown) => onInputFocus(frame as never);
    return null;
  }
  let renderer: { unmount: () => void } | undefined;
  act(() => {
    renderer = create(<Probe />);
  });
  return {
    scrollTo,
    scrollView,
    input,
    field,
    focusedInput,
    fieldRef,
    show: (screenY: number) => act(() => listeners.keyboardDidShow({ endCoordinates: { screenY } })),
    hide: () => act(() => listeners.keyboardDidHide({ endCoordinates: { screenY: 1334 } })),
    focus: (frame?: unknown) => act(() => focus(frame)),
    unmount: () => act(() => renderer?.unmount()),
  };
}

/** scrollViewY + contentY + inputHeight + gap: the offset that clears a limit is this minus the limit. */
const CLEAR_OF_LIMIT_BASE = 100 + 700 + 50 + INPUT_KEYBOARD_GAP;

describe('useKeepFocusedInputAboveKeyboard: verify and correct', () => {
  const originalOS = Platform.OS;
  /** The fake clock's time when a test starts, to read the attempts as offsets from it. */
  let start = 0;

  beforeEach(() => {
    jest.useFakeTimers();
    start = jest.now();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    (Platform as unknown as { OS: string }).OS = originalOS;
  });

  it('scrolls again when the resize cut the first scroll short, and stops once the input is clear', () => {
    const hook = mountHook();
    // The keyboard reports its top at 560, but the scroll view still has its full height,
    // so its range is too small: the scroll is clamped.
    hook.show(560);
    act(() => jest.advanceTimersByTime(50));
    expect(hook.scrollTo).toHaveBeenCalledTimes(1);
    expect(hook.scrollTo).toHaveBeenLastCalledWith({ y: CLEAR_OF_LIMIT_BASE - 560, animated: true });

    // The window has shrunk (the container now ends at 500) and the clamped scroll moved
    // the input only to 540: still covered, so the offset is computed again and scrolled.
    hook.scrollView.height = 400;
    hook.input.y = 540;
    act(() => jest.advanceTimersByTime(120));
    expect(hook.scrollTo).toHaveBeenCalledTimes(2);
    expect(hook.scrollTo).toHaveBeenLastCalledWith({ y: CLEAR_OF_LIMIT_BASE - 500, animated: true });

    // That scroll took: the input is clear, so no further attempt follows.
    hook.input.y = 440;
    act(() => jest.advanceTimersByTime(300));
    act(() => jest.advanceTimersByTime(5000));
    expect(hook.scrollTo).toHaveBeenCalledTimes(2);
    hook.unmount();
  });

  it('verifies and corrects on the focus path too, when the keyboard is already open', () => {
    const hook = mountHook();
    hook.input.y = 440;
    hook.show(560);
    act(() => jest.advanceTimersByTime(50));
    expect(hook.scrollTo).not.toHaveBeenCalled();

    hook.input.y = 600;
    hook.focus();
    expect(hook.scrollTo).toHaveBeenCalledTimes(1);
    expect(hook.scrollTo).toHaveBeenLastCalledWith({ y: CLEAR_OF_LIMIT_BASE - 560, animated: true });

    hook.scrollView.height = 400;
    hook.input.y = 540;
    act(() => jest.advanceTimersByTime(120));
    expect(hook.scrollTo).toHaveBeenLastCalledWith({ y: CLEAR_OF_LIMIT_BASE - 500, animated: true });

    hook.input.y = 440;
    act(() => jest.advanceTimersByTime(5000));
    expect(hook.scrollTo).toHaveBeenCalledTimes(2);
    hook.unmount();
  });

  it('drops the pending re-measure when a new keyboard event arrives, and stops after three scrolls', () => {
    const hook = mountHook();
    const scrollTimes: number[] = [];
    hook.scrollTo.mockImplementation(() => {
      scrollTimes.push(jest.now() - start);
    });
    // The input stays covered on every measure.
    hook.show(560);
    act(() => jest.advanceTimersByTime(100));
    hook.show(500);
    act(() => jest.advanceTimersByTime(5000));
    // The first sequence scrolled at 50 and had a re-measure due at 170; the event at 100
    // dropped it. The second sequence scrolled at 150, 270 and 570, its three attempts.
    expect(scrollTimes).toEqual([50, 150, 270, 570]);
    hook.unmount();
  });

  it('drops the pending re-measure when the keyboard hides', () => {
    const hook = mountHook();
    hook.show(560);
    act(() => jest.advanceTimersByTime(100));
    hook.hide();
    act(() => jest.advanceTimersByTime(5000));
    expect(hook.scrollTo).toHaveBeenCalledTimes(1);
    hook.unmount();
  });

  it('drops the pending re-measure on unmount', () => {
    const hook = mountHook();
    hook.show(560);
    act(() => jest.advanceTimersByTime(100));
    hook.unmount();
    act(() => jest.advanceTimersByTime(5000));
    expect(hook.scrollTo).toHaveBeenCalledTimes(1);
  });
});

describe('useKeepFocusedInputAboveKeyboard: the field around the input', () => {
  // The phone log of the finding (2026-12-05): the note's text line measures 19.8 of the
  // 54-point bordered row, and the phone keeps the scroll view at its full height under
  // the keyboard (the limit is the keyboard's top).
  const PHONE = {
    keyboardTop: 475.05, scrollViewY: 0, scrollViewHeight: 841.52,
    inputY: 696, inputHeight: 19.81, inputContentY: 696, fieldY: 690, fieldHeight: 54, fieldContentY: 690,
  };
  /** The offset that clears the keyboard for a frame at contentY with the given height. */
  const offsetFor = (contentY: number, height: number) =>
    PHONE.scrollViewY + contentY + height + INPUT_KEYBOARD_GAP - PHONE.keyboardTop;
  const originalOS = Platform.OS;

  beforeEach(() => {
    jest.useFakeTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    (Platform as unknown as { OS: string }).OS = originalOS;
  });

  /** The phone's layout: the keyboard top, the full-height scroll view, the text line and its row. */
  function phoneLayout(hook: ReturnType<typeof mountHook>) {
    hook.scrollView.y = PHONE.scrollViewY;
    hook.scrollView.height = PHONE.scrollViewHeight;
    hook.input.y = PHONE.inputY;
    hook.input.height = PHONE.inputHeight;
    hook.input.contentY = PHONE.inputContentY;
    hook.field.y = PHONE.fieldY;
    hook.field.height = PHONE.fieldHeight;
    hook.field.contentY = PHONE.fieldContentY;
    return hook;
  }

  it('a focus with a field measures the field, not the text line inside it', () => {
    const hook = phoneLayout(mountHook());
    hook.show(PHONE.keyboardTop);
    act(() => jest.advanceTimersByTime(50));
    const inputMeasures = hook.focusedInput.measureInWindow.mock.calls.length;
    const fieldMeasures = hook.fieldRef.measureInWindow.mock.calls.length;

    hook.focus(hook.fieldRef);
    // The row's bottom edge plus the gap lands on the keyboard; the text line alone
    // would have stopped 28 points short, which is what the user saw.
    expect(hook.scrollTo).toHaveBeenLastCalledWith({ y: offsetFor(PHONE.fieldContentY, PHONE.fieldHeight), animated: true });
    expect(hook.scrollTo.mock.calls.at(-1)?.[0].y).toBeCloseTo(276.95, 5);
    expect(offsetFor(PHONE.inputContentY, PHONE.inputHeight)).toBeCloseTo(248.76, 5);
    expect(hook.focusedInput.measureInWindow).toHaveBeenCalledTimes(inputMeasures);
    expect(hook.fieldRef.measureInWindow).toHaveBeenCalledTimes(fieldMeasures + 1);
    hook.unmount();
  });

  it('the keyboard show path measures the field the focus remembered', () => {
    const hook = phoneLayout(mountHook());
    // Focus precedes the keyboard: with the keyboard closed the handler only remembers the field.
    hook.focus(hook.fieldRef);
    expect(hook.scrollTo).not.toHaveBeenCalled();
    const inputMeasures = hook.focusedInput.measureInWindow.mock.calls.length;

    hook.show(PHONE.keyboardTop);
    act(() => jest.advanceTimersByTime(50));
    expect(hook.scrollTo).toHaveBeenCalledTimes(1);
    expect(hook.scrollTo).toHaveBeenLastCalledWith({ y: offsetFor(PHONE.fieldContentY, PHONE.fieldHeight), animated: true });
    expect(hook.focusedInput.measureInWindow).toHaveBeenCalledTimes(inputMeasures);
    hook.unmount();
  });

  it('a focus without a field measures the focused input and forgets the field remembered before', () => {
    const hook = phoneLayout(mountHook());
    hook.focus(hook.fieldRef);
    hook.focus();
    const fieldMeasures = hook.fieldRef.measureInWindow.mock.calls.length;

    hook.show(PHONE.keyboardTop);
    act(() => jest.advanceTimersByTime(50));
    expect(hook.scrollTo).toHaveBeenLastCalledWith({ y: offsetFor(PHONE.inputContentY, PHONE.inputHeight), animated: true });
    expect(hook.fieldRef.measureInWindow).toHaveBeenCalledTimes(fieldMeasures);
    hook.unmount();
  });

  it('the keyboard hiding forgets the field', () => {
    const hook = phoneLayout(mountHook());
    hook.show(PHONE.keyboardTop);
    act(() => jest.advanceTimersByTime(50));
    hook.focus(hook.fieldRef);
    expect(hook.scrollTo).toHaveBeenLastCalledWith({ y: offsetFor(PHONE.fieldContentY, PHONE.fieldHeight), animated: true });
    const fieldMeasures = hook.fieldRef.measureInWindow.mock.calls.length;

    hook.hide();
    hook.show(PHONE.keyboardTop);
    act(() => jest.advanceTimersByTime(50));
    expect(hook.scrollTo).toHaveBeenLastCalledWith({ y: offsetFor(PHONE.inputContentY, PHONE.inputHeight), animated: true });
    expect(hook.fieldRef.measureInWindow).toHaveBeenCalledTimes(fieldMeasures);
    hook.unmount();
  });
});

describe('keyboardTopInWindow: the keyboard edge in the coordinates of measureInWindow', () => {
  const originalOS = Platform.OS;
  afterEach(() => {
    (Platform as unknown as { OS: string }).OS = originalOS;
  });

  it('uses the event value as it is on iOS, where the window is the screen', () => {
    (Platform as unknown as { OS: string }).OS = 'ios';
    expect(keyboardTopInWindow(475.05, 876.5, 841.52)).toBe(475.05);
  });

  it("moves the keyboard's top up by the height the screen has over the window on Android", () => {
    // The phone finding of 2026-12-05: the event's screenY (475.05) counts from the top
    // of the screen, the measured frames from the top of the app window 35 below it.
    (Platform as unknown as { OS: string }).OS = 'android';
    expect(keyboardTopInWindow(475.05, 876.5, 841.52)).toBeCloseTo(440.07, 5);
  });

  it('leaves the value alone on Android when the window fills the screen', () => {
    (Platform as unknown as { OS: string }).OS = 'android';
    expect(keyboardTopInWindow(475.05, 841.52, 841.52)).toBe(475.05);
  });

  it("never moves the keyboard's top down when the window reports taller than the screen", () => {
    (Platform as unknown as { OS: string }).OS = 'android';
    expect(keyboardTopInWindow(475.05, 800, 841.52)).toBe(475.05);
  });
});

describe('useKeepFocusedInputAboveKeyboard: the keyboard edge on a phone whose window starts below the status bar', () => {
  const originalOS = Platform.OS;
  const realGet = Dimensions.get.bind(Dimensions);
  beforeEach(() => {
    jest.useFakeTimers();
    (Platform as unknown as { OS: string }).OS = 'android';
    // The phone of the finding: a screen 876.5 tall, an app window of 841.52 that starts below its top.
    const window = { ...realGet('window'), height: 841.52 };
    jest.spyOn(Dimensions, 'get').mockImplementation(((name: 'screen' | 'window') =>
      name === 'screen' ? { ...window, height: 876.5 } : window) as never);
  });
  afterEach(() => {
    (Platform as unknown as { OS: string }).OS = originalOS;
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('clears the field of the keyboard as the phone shows it, not of the lower edge the event reports', () => {
    const hook = mountHook();
    hook.show(475.05);
    act(() => jest.advanceTimersByTime(50));
    // limit = 475.05 - (876.5 - 841.52): the keyboard's top in window coordinates
    const lastScroll = hook.scrollTo.mock.calls[hook.scrollTo.mock.calls.length - 1][0];
    expect(lastScroll.animated).toBe(true);
    expect(lastScroll.y).toBeCloseTo(CLEAR_OF_LIMIT_BASE - 440.07, 5);
    hook.unmount();
  });
});
