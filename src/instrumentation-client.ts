// Register before the App Router. Once its popstate handler runs, the page
// (including any open editor) can already be unmounted.
window.addEventListener("popstate", (event) => {
  if (!window.dispatchEvent(new Event("wedora:history-traverse", { cancelable: true }))) {
    event.stopImmediatePropagation();
  }
});
