import type { MindMapTree } from "../domain/types";
import { renderMindMapShell } from "./mindmap-render";
import {
  captureScrollPositions,
  restoreScrollPositions,
} from "./mindmap-scroll";
import {
  selectMindMapNode,
  viewState,
} from "./view-state";

function mountMindMapView(dialog: any, tree: MindMapTree) {
  const root = dialog.window?.document.getElementById("mindmap-root");
  if (!root) {
    return;
  }

  const render = () => {
    const scrollPositions = captureScrollPositions(root);
    root.innerHTML = renderMindMapShell(tree);
    restoreScrollPositions(root, scrollPositions);
  };

  if (!root.dataset.mindmapBound) {
    root.dataset.mindmapBound = "true";
    root.addEventListener("click", (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const nodeElement = target?.closest("[data-node-id]") as
        | HTMLElement
        | null;
      if (!nodeElement) return;

      const nodeId = nodeElement.dataset.nodeId;
      if (!nodeId) return;

      selectMindMapNode(nodeId);
      render();
    });
    root.addEventListener("keydown", (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;

      const target = event.target as HTMLElement | null;
      const nodeElement = target?.closest("[data-node-id]") as
        | HTMLElement
        | null;
      if (!nodeElement?.dataset.nodeId) return;

      event.preventDefault();
      selectMindMapNode(nodeElement.dataset.nodeId);
      render();
    });
  }

  render();
}

export async function openMindMapView(tree: MindMapTree) {
  viewState.tree = tree;
  selectMindMapNode(tree.root.id);

  let dialog: any;
  const dialogData = {
    loadCallback: () => {
      if (!dialog) return;
      mountMindMapView(dialog, tree);
      ztoolkit.log("Mind map view opened");
    },
    unloadCallback: () => {
      ztoolkit.log("Mind map view closed");
    },
  };

  dialog = new ztoolkit.Dialog(1, 1)
    .addCell(0, 0, {
      tag: "div",
      namespace: "html",
      attributes: {
        id: "mindmap-root",
      },
      properties: {
        innerHTML: "",
      },
      styles: {
        width: "100%",
        maxWidth: "calc(100vw - 32px)",
        height: "100%",
        maxHeight: "calc(100vh - 32px)",
        minWidth: "320px",
        minHeight: "320px",
        overflow: "auto",
      },
    })
    .setDialogData(dialogData);

  dialog.open("ZoteroMindMap", {
    centerscreen: true,
    resizable: true,
    fitContent: false,
    width: 1280,
    height: 840,
    noDialogMode: true,
  });
}
