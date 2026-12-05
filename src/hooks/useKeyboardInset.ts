import { RefObject, useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';

/** Anything that can report its frame in window coordinates (View, ScrollView). */
type Measurable = {
  measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void;
};

/**
 * The keyboard's top edge in the coordinates `measureInWindow` reports.
 *
 * On iOS the window is the screen, so the keyboard event's `screenY` can be used
 * as it is. On Android React Native reports `screenY` from the top of the screen
 * (it reads the window's visible display frame), while `measureInWindow` counts
 * from the top of the app window, which starts below the status bar on some
 * setups. The height the screen has over the window is that difference: on the
 * phone this was found on (2026-12-05) it was about 35, which left the lower half
 * of a field behind the keyboard.
 */
export function keyboardTopInWindow(
  screenY: number,
  screenHeight: number = Dimensions.get('screen').height,
  windowHeight: number = Dimensions.get('window').height,
): number {
  if (Platform.OS !== 'android') return screenY;
  return screenY - Math.max(0, screenHeight - windowHeight);
}

/**
 * How much of the measured container the soft keyboard covers, in points — the
 * value to add to a scroll container's bottom padding so its last fields (note,
 * save) can be scrolled above the keyboard.
 *
 * Padding by the measured overlap instead of a fixed keyboard height keeps
 * Android honest: when the platform runs `adjustResize` the container's frame
 * has already shrunk by the time we measure, so the overlap is 0 and nothing is
 * padded twice; under `pan` (or on iOS) the covered part is padded exactly.
 * The maths is in window coordinates, so it holds in any orientation.
 */
export function useKeyboardInset(ref: RefObject<Measurable | null>): number {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const measure = (keyboardTop: number) => {
      // Android settles the resized window after the event fires; measure a
      // tick later so an adjustResize layout already reports its smaller frame.
      timer = setTimeout(() => {
        ref.current?.measureInWindow((_x, y, _width, height) => {
          setInset(Math.max(0, Math.round(y + height - keyboardTop)));
        });
      }, 50);
    };

    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillChangeFrame' : 'keyboardDidShow',
      (event) => measure(keyboardTopInWindow(event.endCoordinates.screenY)),
    );
    const hideSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      if (timer) clearTimeout(timer);
      setInset(0);
    });

    return () => {
      if (timer) clearTimeout(timer);
      showSub.remove();
      hideSub.remove();
    };
  }, [ref]);

  return inset;
}
