import React, { act } from 'react';
// @ts-expect-error react-test-renderer ships no types; the test uses create and unmount only.
import { create } from 'react-test-renderer';
import { Keyboard, Platform, TextInput } from 'react-native';
import { INPUT_KEYBOARD_GAP, scrollOffsetAboveKeyboard, useKeepFocusedInputAboveKeyboard } from '@/hooks/useKeepFocusedInputAboveKeyboard';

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

/**
 * Mounts the hook over a mocked scroll container, content view and focused input, on
 * Android (resize mode). The frames are plain objects a test changes between attempts:
 * the mocks do not clamp scrollTo, so a test plays the clamp by reporting where the
 * scroll view's range would have left the input.
 */
function mountHook() {
  const scrollTo = jest.fn();
  /** The scroll container's window frame; its height is the full one until the window has shrunk. */
  const frame = { y: 100, height: 700 };
  /** The focused input's window frame: where the last scroll left it. */
  const input = { y: 600, height: 50 };
  const contentY = 700;
  const scroll = {
    scrollTo,
    measureInWindow: (onSuccess: MeasureCallback) => onSuccess(0, frame.y, 390, frame.height),
    getInnerViewRef: () => ({}) as never,
  };
  const focusedInput = {
    measureInWindow: (onSuccess: MeasureCallback) => onSuccess(0, input.y, 300, input.height),
    measureLayout: (_relativeTo: unknown, onSuccess: MeasureCallback) => onSuccess(0, contentY, 300, input.height),
  };
  jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockImplementation(() => focusedInput as never);
  const listeners: Record<string, KeyboardListener> = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, listener: KeyboardListener) => {
    listeners[event] = listener;
    return { remove: () => undefined };
  }) as never);
  (Platform as unknown as { OS: string }).OS = 'android';

  let focus = () => undefined as void;
  function Probe() {
    focus = useKeepFocusedInputAboveKeyboard({ current: scroll });
    return null;
  }
  let renderer: { unmount: () => void } | undefined;
  act(() => {
    renderer = create(<Probe />);
  });
  return {
    scrollTo,
    frame,
    input,
    show: (screenY: number) => act(() => listeners.keyboardDidShow({ endCoordinates: { screenY } })),
    hide: () => act(() => listeners.keyboardDidHide({ endCoordinates: { screenY: 1334 } })),
    focus: () => act(() => focus()),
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
    hook.frame.height = 400;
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

    hook.frame.height = 400;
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
