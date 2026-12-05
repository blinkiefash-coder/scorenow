// Fields start read-only so browsers can't pre-fill saved logins on page load;
// the first pointer/focus inside the form unlocks every field.
export const preventPrefill = {
  onPointerDownCapture: unlockForm,
  onFocusCapture: unlockForm,
}

function unlockForm(event: { currentTarget: HTMLElement }) {
  event.currentTarget.querySelectorAll<HTMLInputElement>('input[data-no-prefill]').forEach((input) => { input.readOnly = false })
}
