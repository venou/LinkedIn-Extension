// Content script for LinkedIn pages
// This script runs in the context of LinkedIn pages

console.log("LinkedIn Automation Suite content script loaded");

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "checkLinkedInLogin") {
    // Check if user is logged in by looking for profile elements
    const isLoggedIn = document.querySelector(".global-nav__me") !== null;
    sendResponse({ loggedIn: isLoggedIn });
  }

  return true; // Keep message channel open for async response
});

// Helper function to wait for element
function waitForElement(selector, timeout = 10000) {
  return new Promise((resolve, reject) => {
    const element = document.querySelector(selector);
    if (element) {
      return resolve(element);
    }

    const observer = new MutationObserver((mutations) => {
      const element = document.querySelector(selector);
      if (element) {
        observer.disconnect();
        resolve(element);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    setTimeout(() => {
      observer.disconnect();
      reject(new Error(`Element ${selector} not found within ${timeout}ms`));
    }, timeout);
  });
}

// Export helper for use in injected scripts
window.linkedInHelpers = {
  waitForElement,
};
