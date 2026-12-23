"use client";

import { useEffect } from "react";

// Keep same-origin IndexedDB and old inventory bookmarks after moving the editor.
export function LegacyLinks() {
  useEffect(() => {
    function openWorkspace() {
      const route = location.hash;
      if (
        /^#(?:new|inventory|listings|sales|storage|item|edit|duplicate|template)(?:\/|$)/.test(
          route,
        )
      ) {
        location.replace("/local" + route);
      }
    }
    openWorkspace();
    window.addEventListener("hashchange", openWorkspace);
    return () => window.removeEventListener("hashchange", openWorkspace);
  }, []);
  return null;
}
