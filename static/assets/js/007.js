// t.js
window.addEventListener("load", () => {
  navigator.serviceWorker.register("../sw.js?v=2026-08-17", { scope: "/a/" });
  const form = document.getElementById("fv");
  const input = document.getElementById("iv");
  if (form && input) {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const formValue = input.value.trim();
      const url = isUrl(formValue)
        ? prependHttps(formValue)
        : `https://www.google.com/search?q=${formValue}`;
      processUrl(url);
    });
  }
  function processUrl(url) {
    sessionStorage.setItem("GoUrl", __uv$config.encodeUrl(url));
    sessionStorage.setItem("GoUrlReal", url);
    const iframeContainer = document.getElementById("frame-container");
    const activeIframe = Array.from(iframeContainer.querySelectorAll("iframe")).find(
      iframe => iframe.classList.contains("active"),
    );
    activeIframe.src = `/a/${__uv$config.encodeUrl(url)}`;
    activeIframe.dataset.tabUrl = url;
    input.value = url;
    console.log(activeIframe.dataset.tabUrl);
  }
  function isUrl(val = "") {
    if (
      /^http(s?):\/\//.test(val) ||
      (val.includes(".") && val.substr(0, 1) !== " ")
    ) {
      return true;
    }
    return false;
  }
  function prependHttps(url) {
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      return `https://${url}`;
    }
    return url;
  }
});
document.addEventListener("DOMContentLoaded", event => {
  const addTabButton = document.getElementById("add-tab");
  const tabList = document.getElementById("tab-list");
  const iframeContainer = document.getElementById("frame-container");
  let tabCounter = 1;
  addTabButton.addEventListener("click", () => {
    createNewTab();
    Load();
  });
  // The iframe sandbox intentionally omits allow-popups, so any link or form
  // that targets a new browsing context (target="_blank", or a name with no
  // matching frame) gets silently blocked by the browser itself. Filtering
  // extensions watch for exactly that "frame tried to spawn a browsing
  // context" event as a proxy signature, so nothing here is ever allowed to
  // ask the browser for a real new window - everything gets routed into the
  // app's own tab system (or kept in the same frame) instead.
  //
  // Every same-frame link click is also forced through a full iframe.src
  // reassignment rather than left to the browser's native in-place
  // navigation, so a site's own client-side router can never take over a
  // click and soft-navigate in place - every click behaves exactly like
  // pasting that URL into the address bar from scratch.
  function hardenNavigation(iframe, openInNewTab) {
    const doc = iframe.contentDocument;
    if (!doc) return;
    const escapesFrame = target => {
      if (!target) return false;
      const t = target.toLowerCase();
      if (t === "_self" || t === "_parent" || t === "_top") return false;
      if (t !== "_blank" && doc.getElementsByName(target).length) return false;
      return true;
    };
    const toProxiedPath = href => {
      const prefix = `${window.location.origin}/a/`;
      return href.startsWith(prefix)
        ? href.slice(window.location.origin.length)
        : `/a/${__uv$config.encodeUrl(href)}`;
    };
    // If href wasn't already proxied, it IS the real destination URL. If it
    // was, only the UV codec ("/a/", not "/a/q/") can be decoded back
    // client-side - Dynamic's AES encoding is one-way without the server.
    const resolveRealUrl = (href, path) => {
      const prefix = `${window.location.origin}/a/`;
      if (!href.startsWith(prefix)) return href;
      if (path.startsWith("/a/q/")) return null;
      try {
        return __uv$config.decodeUrl(path.slice(3));
      } catch {
        return null;
      }
    };
    const interceptClick = event => {
      const anchor = event.target && event.target.closest && event.target.closest("a[href]");
      if (!anchor) return;
      const rawHref = anchor.getAttribute("href") || "";
      if (!rawHref || rawHref.startsWith("#") || /^(javascript|mailto|tel|sms):/i.test(rawHref)) {
        // In-page anchors and non-navigational schemes behave natively.
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      const path = toProxiedPath(anchor.href);
      const realUrl = resolveRealUrl(anchor.href, path);
      if (event.type === "auxclick" || escapesFrame(anchor.target)) {
        sessionStorage.setItem("URL", path);
        if (realUrl) {
          sessionStorage.setItem("URLReal", realUrl);
        } else {
          sessionStorage.removeItem("URLReal");
        }
        createNewTab();
      } else {
        iframe.src = path;
        if (realUrl) {
          iframe.dataset.tabUrl = realUrl;
        } else {
          delete iframe.dataset.tabUrl;
        }
      }
    };
    doc.addEventListener("click", interceptClick, true);
    doc.addEventListener("auxclick", interceptClick, true);
    doc.addEventListener(
      "submit",
      event => {
        const form = event.target;
        if (form && form.tagName === "FORM" && escapesFrame(form.target)) {
          form.target = "_self";
        }
      },
      true,
    );
  }
  function createNewTab() {
    const newTab = document.createElement("li");
    const tabTitle = document.createElement("span");
    const newIframe = document.createElement("iframe");
    newIframe.sandbox =
      "allow-same-origin allow-scripts allow-forms allow-pointer-lock allow-modals allow-orientation-lock allow-presentation allow-storage-access-by-user-activation";
    // When Top Navigation is not allowed links with the "top" value will be entirely blocked, if we allow Top Navigation it will overwrite the tab, which is obviously not wanted.
    tabTitle.textContent = `New Tab ${tabCounter}`;
    tabTitle.className = "t";
    newTab.dataset.tabId = tabCounter;
    newTab.addEventListener("click", switchTab);
    newTab.setAttribute("draggable", true);
    const closeButton = document.createElement("button");
    closeButton.classList.add("close-tab");
    closeButton.innerHTML = "&#10005;";
    closeButton.addEventListener("click", closeTab);
    newTab.appendChild(tabTitle);
    newTab.appendChild(closeButton);
    tabList.appendChild(newTab);
    const allTabs = Array.from(tabList.querySelectorAll("li"));
    for (const tab of allTabs) {
      tab.classList.remove("active");
    }
    const allIframes = Array.from(iframeContainer.querySelectorAll("iframe"));
    for (const iframe of allIframes) {
      iframe.classList.remove("active");
    }
    newTab.classList.add("active");
    newIframe.dataset.tabId = tabCounter;
    newIframe.classList.add("active");
    newIframe.addEventListener("load", () => {
      const title = newIframe.contentDocument.title;
      if (title.length <= 1) {
        tabTitle.textContent = "Tab";
      } else {
        tabTitle.textContent = title;
      }
      const openInNewTab = url => {
        sessionStorage.setItem("URL", `/a/${__uv$config.encodeUrl(url)}`);
        sessionStorage.setItem("URLReal", url);
        createNewTab();
        return null;
      };
      newIframe.contentWindow.open = openInNewTab;
      hardenNavigation(newIframe, openInNewTab);
      if (newIframe.contentDocument.documentElement.outerHTML.trim().length > 0) {
        Load();
      }
      Load();
    });
    const goUrl = sessionStorage.getItem("GoUrl");
    const goUrlReal = sessionStorage.getItem("GoUrlReal");
    const url = sessionStorage.getItem("URL");
    const urlReal = sessionStorage.getItem("URLReal");

    if (tabCounter === 0 || tabCounter === 1) {
      if (goUrl !== null) {
        if (goUrl.includes("/e/")) {
          newIframe.src = window.location.origin + goUrl;
        } else {
          newIframe.src = `${window.location.origin}/a/${goUrl}`;
          if (goUrlReal) newIframe.dataset.tabUrl = goUrlReal;
        }
      } else {
        newIframe.src = "/";
      }
    } else if (tabCounter > 1) {
      if (url !== null) {
        newIframe.src = window.location.origin + url;
        if (urlReal) newIframe.dataset.tabUrl = urlReal;
        sessionStorage.removeItem("URL");
        sessionStorage.removeItem("URLReal");
      } else if (goUrl !== null) {
        if (goUrl.includes("/e/")) {
          newIframe.src = window.location.origin + goUrl;
        } else {
          newIframe.src = `${window.location.origin}/a/${goUrl}`;
          if (goUrlReal) newIframe.dataset.tabUrl = goUrlReal;
        }
      } else {
        newIframe.src = "/";
      }
    }

    iframeContainer.appendChild(newIframe);
    tabCounter += 1;
  }
  function closeTab(event) {
    event.stopPropagation();
    const tabId = event.target.closest("li").dataset.tabId;
    const tabToRemove = tabList.querySelector(`[data-tab-id='${tabId}']`);
    const iframeToRemove = iframeContainer.querySelector(`[data-tab-id='${tabId}']`);
    if (tabToRemove && iframeToRemove) {
      tabToRemove.remove();
      iframeToRemove.remove();
      const remainingTabs = Array.from(tabList.querySelectorAll("li"));
      if (remainingTabs.length === 0) {
        tabCounter = 0;
        document.getElementById("iv").value = "";
      } else {
        const nextTabIndex = remainingTabs.findIndex(
          tab => tab.dataset.tabId !== tabId,
        );
        if (nextTabIndex > -1) {
          const nextTabToActivate = remainingTabs[nextTabIndex];
          const nextIframeToActivate = iframeContainer.querySelector(
            `[data-tab-id='${nextTabToActivate.dataset.tabId}']`,
          );
          for (const tab of remainingTabs) {
            tab.classList.remove("active");
          }
          remainingTabs[nextTabIndex].classList.add("active");
          const allIframes = Array.from(iframeContainer.querySelectorAll("iframe"));
          for (const iframe of allIframes) {
            iframe.classList.remove("active");
          }
          nextIframeToActivate.classList.add("active");
        }
      }
    }
  }
  function switchTab(event) {
    const tabId = event.target.closest("li").dataset.tabId;
    const allTabs = Array.from(tabList.querySelectorAll("li"));
    for (const tab of allTabs) {
      tab.classList.remove("active");
    }
    const allIframes = Array.from(iframeContainer.querySelectorAll("iframe"));
    for (const iframe of allIframes) {
      iframe.classList.remove("active");
    }
    const selectedTab = tabList.querySelector(`[data-tab-id='${tabId}']`);
    if (selectedTab) {
      selectedTab.classList.add("active");
      Load();
    } else {
      console.log("No selected tab found with ID:", tabId);
    }
    const selectedIframe = iframeContainer.querySelector(`[data-tab-id='${tabId}']`);
    if (selectedIframe) {
      selectedIframe.classList.add("active");
    } else {
      console.log("No selected iframe found with ID:", tabId);
    }
  }
  let dragTab = null;
  tabList.addEventListener("dragstart", event => {
    dragTab = event.target;
  });
  tabList.addEventListener("dragover", event => {
    event.preventDefault();
    const targetTab = event.target;
    if (targetTab.tagName === "LI" && targetTab !== dragTab) {
      const targetIndex = Array.from(tabList.children).indexOf(targetTab);
      const dragIndex = Array.from(tabList.children).indexOf(dragTab);
      if (targetIndex < dragIndex) {
        tabList.insertBefore(dragTab, targetTab);
      } else {
        tabList.insertBefore(dragTab, targetTab.nextSibling);
      }
    }
  });
  tabList.addEventListener("dragend", () => {
    dragTab = null;
  });
  createNewTab();
});
// Reload
function reload() {
  const activeIframe = document.querySelector("#frame-container iframe.active");
  if (activeIframe) {
    // biome-ignore lint/correctness/noSelfAssign:
    activeIframe.src = activeIframe.src;
    Load();
  } else {
    console.error("No active iframe found");
  }
}

// Popout
function popout() {
  const activeIframe = document.querySelector("#frame-container iframe.active");
  if (activeIframe) {
    const newWindow = window.open("about:blank", "_blank");
    if (newWindow) {
      const name = localStorage.getItem("name") || "My Drive - Google Drive";
      const icon =
        localStorage.getItem("icon") ||
        "https://ssl.gstatic.com/docs/doclist/images/drive_2022q3_32dp.png";
      newWindow.document.title = name;
      const link = newWindow.document.createElement("link");
      link.rel = "icon";
      link.href = encodeURI(icon);
      newWindow.document.head.appendChild(link);

      const newIframe = newWindow.document.createElement("iframe");
      const style = newIframe.style;
      style.position = "fixed";
      style.top = style.bottom = style.left = style.right = 0;
      style.border = style.outline = "none";
      style.width = style.height = "100%";

      newIframe.src = activeIframe.src;

      newWindow.document.body.appendChild(newIframe);
    }
  } else {
    console.error("No active iframe found");
  }
}

function eToggle() {
  const activeIframe = document.querySelector("#frame-container iframe.active");
  if (!activeIframe) {
    console.error("No active iframe found");
    return;
  }
  const erudaWindow = activeIframe.contentWindow;
  if (!erudaWindow) {
    console.error("No content window found for the active iframe");
    return;
  }
  if (erudaWindow.eruda) {
    if (erudaWindow.eruda._isInit) {
      erudaWindow.eruda.destroy();
    } else {
      console.error("Eruda is not initialized in the active iframe");
    }
  } else {
    const erudaDocument = activeIframe.contentDocument;
    if (!erudaDocument) {
      console.error("No content document found for the active iframe");
      return;
    }
    const script = erudaDocument.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/eruda";
    script.onload = () => {
      if (!erudaWindow.eruda) {
        console.error("Failed to load Eruda in the active iframe");
        return;
      }
      erudaWindow.eruda.init();
      erudaWindow.eruda.show();
    };
    erudaDocument.head.appendChild(script);
  }
}
// Fullscreen
function FS() {
  const activeIframe = document.querySelector("#frame-container iframe.active");
  if (activeIframe) {
    if (activeIframe.contentDocument.fullscreenElement) {
      activeIframe.contentDocument.exitFullscreen();
    } else {
      activeIframe.contentDocument.documentElement.requestFullscreen();
    }
  } else {
    console.error("No active iframe found");
  }
}
const fullscreenButton = document.getElementById("fullscreen-button");
fullscreenButton.addEventListener("click", FS);
// Home
function Home() {
  window.location.href = "./";
}
const homeButton = document.getElementById("home-page");
homeButton.addEventListener("click", Home);
// Back
function goBack() {
  const activeIframe = document.querySelector("#frame-container iframe.active");
  if (activeIframe) {
    activeIframe.contentWindow.history.back();
    iframe.src = activeIframe.src;
    Load();
  } else {
    console.error("No active iframe found");
  }
}
// Forward
function goForward() {
  const activeIframe = document.querySelector("#frame-container iframe.active");
  if (activeIframe) {
    activeIframe.contentWindow.history.forward();
    iframe.src = activeIframe.src;
    Load();
  } else {
    console.error("No active iframe found");
  }
}
// Remove Nav
document.addEventListener("DOMContentLoaded", () => {
  const tb = document.getElementById("tabs-button");
  const nb = document.getElementById("right-side-nav");
  tb.addEventListener("click", () => {
    const activeIframe = document.querySelector("#frame-container iframe.active");
    if (nb.style.display === "none") {
      nb.style.display = "";
      activeIframe.style.top = "10%";
      activeIframe.style.height = "90%";
      tb.querySelector("i").classList.remove("fa-magnifying-glass-plus");
      tb.querySelector("i").classList.add("fa-magnifying-glass-minus");
    } else {
      nb.style.display = "none";
      activeIframe.style.top = "5%";
      activeIframe.style.height = "95%";
      tb.querySelector("i").classList.remove("fa-magnifying-glass-minus");
      tb.querySelector("i").classList.add("fa-magnifying-glass-plus");
    }
  });
});
if (navigator.userAgent.includes("Chrome")) {
  window.addEventListener("resize", () => {
    navigator.keyboard.lock(["Escape"]);
  });
}
function Load() {
  const activeIframe = document.querySelector("#frame-container iframe.active");
  if (
    activeIframe &&
    activeIframe.contentWindow.document.readyState === "complete"
  ) {
    const website = activeIframe.contentWindow.document.location.href;
    let realUrl;
    // The dynamic prefix has to be tested first: "/a/q/..." matches "/a/" too.
    if (website.includes("/a/q/")) {
      const websitePath = website
        .replace(window.location.origin, "")
        .replace("/a/q/", "");
      localStorage.setItem("decoded", websitePath);
      // Dynamic encodes inside its service worker, so show the URL this tab
      // was opened with rather than trying to decode the path here.
      realUrl = activeIframe.dataset.tabUrl || websitePath;
    } else if (website.includes("/a/")) {
      const websitePath = website
        .replace(window.location.origin, "")
        .replace("/a/", "");
      localStorage.setItem("decoded", websitePath);
      realUrl = activeIframe.dataset.tabUrl || __uv$config.decodeUrl(websitePath);
    } else {
      realUrl = website.replace(window.location.origin, "");
      localStorage.setItem("decoded", realUrl);
    }
    document.getElementById("iv").value = realUrl;
    updateCopyLinkButton(realUrl);
  }
}
// Copy Link
function updateCopyLinkButton(realUrl) {
  const copyButton = document.getElementById("copy-link");
  if (!copyButton) return;
  copyButton.dataset.url = realUrl || "";
  copyButton.title = realUrl ? `Copy link: ${realUrl}` : "Copy link";
}
async function copyLink() {
  const copyButton = document.getElementById("copy-link");
  const url = copyButton && copyButton.dataset.url;
  if (!url) return;
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    const iv = document.getElementById("iv");
    iv.select();
    document.execCommand("copy");
  }
  const icon = copyButton.querySelector("i");
  const original = icon.className;
  icon.className = "fa-solid fa-check";
  setTimeout(() => {
    icon.className = original;
  }, 1200);
}
const copyLinkButton = document.getElementById("copy-link");
if (copyLinkButton) {
  copyLinkButton.addEventListener("click", copyLink);
}
