"use client";
import { useEffect, useEffectEvent, useRef } from "react";

// The Navigation API exposes the traversal distance, even for a multi-page jump.
function historyIndex() {
  return (window as Window & { navigation?: { currentEntry?: { index: number } } })
    .navigation?.currentEntry?.index;
}

export function useEditorNavigation(isDirty: () => boolean, askToLeave: (delta: number) => void) {
  const leaving = useRef(false);
  const shouldWarn = useEffectEvent(() => !leaving.current && isDirty());
  const ask = useEffectEvent(askToLeave);
  useEffect(() => {
    const editorIndex = historyIndex();
    const editorUrl = location.href;
    let returning = 0;
    function onPop(event: Event) {
      // popstate fires after the URL changes. Restore the entry before the App
      // Router unmounts the form, then replay the traversal only on Discard.
      if (returning) {
        event.preventDefault();
        ask(returning);
        returning = 0;
        return;
      }
      if (!shouldWarn()) return;
      event.preventDefault();
      const index = historyIndex();
      if (editorIndex !== undefined && index !== undefined && index !== editorIndex) {
        returning = index - editorIndex;
        history.go(-returning);
      } else {
        // Older browsers don't expose the index. Reopen the current editor.
        history.pushState(null, "", editorUrl);
        ask(-1);
      }
    }
    function onUnload(event: BeforeUnloadEvent) {
      if (shouldWarn()) {
        event.preventDefault();
        event.returnValue = true;
      }
    }
    window.addEventListener("wedora:history-traverse", onPop);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("wedora:history-traverse", onPop);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, []);
  return () => {
    leaving.current = true;
  };
}
