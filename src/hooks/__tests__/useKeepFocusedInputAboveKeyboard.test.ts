import { INPUT_KEYBOARD_GAP, scrollOffsetAboveKeyboard } from '@/hooks/useKeepFocusedInputAboveKeyboard';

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
