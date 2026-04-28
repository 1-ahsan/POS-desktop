export function showApexVimPopup() {
  const popup = document.getElementById('apexvimPopup');
  if (popup) {
    popup.style.display = 'flex';
    const closeBtn = document.getElementById('apexvimPopupCloseBtn');
    if (closeBtn) {
      closeBtn.onclick = () => {
        popup.style.display = 'none';
        popup.style.pointerEvents = 'none';
        setTimeout(() => { popup.style.pointerEvents = 'auto'; }, 500);
      };
    }
  }
}
export function hideApexVimPopup() {
  const popup = document.getElementById('apexvimPopup');
  if (popup) popup.style.display = 'none';
}
