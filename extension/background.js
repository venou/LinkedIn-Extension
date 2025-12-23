const API_BASE_URL = "http://localhost:3000";

// Utility: Random delay
function randomDelay(min, max) {
  return new Promise((resolve) => {
    const delay = Math.floor(Math.random() * (max - min + 1)) + min;
    setTimeout(resolve, delay);
  });
}

// Handle Profile Scraping
async function handleProfileScraping(urls) {
  let successCount = 0;

  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];

    try {
      // Send progress update
      chrome.runtime.sendMessage({
        action: "scrapingProgress",
        current: i + 1,
        total: urls.length,
        status: "Opening profile...",
      });

      // Create new tab and navigate to profile
      const tab = await chrome.tabs.create({ url, active: false });

      // Wait for page to load
      await waitForTabLoad(tab.id);
      await randomDelay(3000, 5000);

      // Send progress update
      chrome.runtime.sendMessage({
        action: "scrapingProgress",
        current: i + 1,
        total: urls.length,
        status: "Extracting data...",
      });

      // Execute content script to extract data
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: extractProfileData,
      });

      if (results && results[0] && results[0].result) {
        const profileData = results[0].result;
        profileData.url = url;

        // Send to backend
        await saveProfileToBackend(profileData);

        successCount++;

        chrome.runtime.sendMessage({
          action: "scrapingProgress",
          current: i + 1,
          total: urls.length,
          status: "✓ Saved successfully",
        });
      } else {
        chrome.runtime.sendMessage({
          action: "scrapingProgress",
          current: i + 1,
          total: urls.length,
          status: "✗ Failed to extract",
        });
      }

      // Close tab and wait before next
      await chrome.tabs.remove(tab.id);
      await randomDelay(2000, 4000);
    } catch (error) {
      console.error(`Error scraping ${url}:`, error);
      chrome.runtime.sendMessage({
        action: "scrapingProgress",
        current: i + 1,
        total: urls.length,
        status: `✗ Error: ${error.message}`,
      });
    }
  }

  // Send completion message
  chrome.runtime.sendMessage({
    action: "scrapingComplete",
    success: successCount,
    total: urls.length,
  });
}

// Profile data extraction function (injected into page)
function extractProfileData() {
  const data = {
    name: "",
    location: "",
    about: "",
    bio: "",
    bio_line: "",
    follower_count: 0,
    connection_count: 0,
  };

  try {
    // Name
    const nameEl = document.querySelector("h1.text-heading-xlarge");
    data.name = nameEl ? nameEl.textContent.trim() : "";

    // Bio line / headline
    const bioLineEl = document.querySelector(".text-body-medium.break-words");
    data.bio_line = bioLineEl ? bioLineEl.textContent.trim() : "";

    // Location
    const locationEl = document.querySelector(
      ".text-body-small.inline.t-black--light.break-words"
    );
    data.location = locationEl ? locationEl.textContent.trim() : "";

    // Follower and connection count
    const statsElements = document.querySelectorAll(
      ".pvs-header__title-container .t-black--light span"
    );
    statsElements.forEach((el) => {
      const text = el.textContent.trim();
      if (text.includes("follower") || text.includes("Follower")) {
        const match = text.match(/(\d+[\d,]*)/);
        if (match) {
          data.follower_count = parseInt(match[1].replace(/,/g, ""));
        }
      }
      if (text.includes("connection") || text.includes("Connection")) {
        const match = text.match(/(\d+[\d,]*)/);
        if (match) {
          data.connection_count = parseInt(match[1].replace(/,/g, ""));
        }
      }
    });

    // About section
    const aboutSection = document.querySelector("#about");
    if (aboutSection) {
      const aboutContainer = aboutSection.closest(".artdeco-card");
      if (aboutContainer) {
        const aboutText = aboutContainer.querySelector(".display-flex.ph5.pv3");
        data.about = aboutText ? aboutText.textContent.trim() : "";
      }
    }

    // Bio (using about as bio if present)
    data.bio = data.about;
  } catch (error) {
    console.error("Error extracting profile data:", error);
  }

  return data;
}

// Save profile to backend
async function saveProfileToBackend(profileData) {
  try {
    const response = await fetch(`${API_BASE_URL}/profiles`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(profileData),
    });

    if (!response.ok) {
      throw new Error(`Backend error: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error saving to backend:", error);
    throw error;
  }
}

// Wait for tab to load
function waitForTabLoad(tabId) {
  return new Promise((resolve) => {
    const listener = (updatedTabId, changeInfo) => {
      if (updatedTabId === tabId && changeInfo.status === "complete") {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
  });
}

// Handle Feed Engagement
async function handleFeedEngagement(likeCount, commentCount) {
  try {
    // Navigate to LinkedIn feed
    const tab = await chrome.tabs.create({
      url: "https://www.linkedin.com/feed/",
      active: true,
    });

    await waitForTabLoad(tab.id);
    await randomDelay(3000, 5000);

    // Start engagement
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: engageWithFeed,
      args: [likeCount, commentCount],
    });

    if (results && results[0] && results[0].result) {
      chrome.runtime.sendMessage({
        action: "engagementComplete",
        liked: results[0].result.liked,
        commented: results[0].result.commented,
      });
    }
  } catch (error) {
    console.error("Error in feed engagement:", error);
    chrome.runtime.sendMessage({
      action: "engagementError",
      error: error.message,
    });
  }
}

// Helper to wait for comment confirmation
function waitForCommentConfirmation(post) {
  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      // Check for various indicators that comment was posted
      const commentConfirmation = post.querySelector(
        ".comments-post-message, .feed-shared-comment"
      );
      if (
        commentConfirmation &&
        commentConfirmation.textContent.includes("CFBR")
      ) {
        observer.disconnect();
        resolve(true);
      }
    });

    observer.observe(post, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    // Timeout after 5 seconds
    setTimeout(() => {
      observer.disconnect();
      resolve(false);
    }, 5000);
  });
}

// Feed engagement function (injected into page)
async function engageWithFeed(targetLikes, targetComments) {
  let liked = 0;
  let commented = 0;
  const engagedPosts = new Set(); // Track posts we've already engaged with

  // Helper to send progress updates
  function sendProgress() {
    chrome.runtime.sendMessage({
      action: "engagementProgress",
      liked,
      commented,
    });
  }

  // Helper for random delay
  function delay(min, max) {
    return new Promise((resolve) => {
      const ms = Math.floor(Math.random() * (max - min + 1)) + min;
      setTimeout(resolve, ms);
    });
  }

  // Scroll to load more posts
  async function scrollAndWait() {
    window.scrollBy(0, 800);
    await delay(1500, 2500);
  }

  // Check if we've reached targets
  function shouldContinue() {
    return liked < targetLikes || commented < targetComments;
  }

  // Get unique identifier for a post
  function getPostIdentifier(post) {
    const link =
      post.querySelector("a[data-id]")?.href ||
      post.querySelector(".update-components-actor__meta-link")?.href ||
      post.querySelector('a[data-control-name="actor"]')?.href;

    if (link) return link;

    const text = post.textContent.substring(0, 100);
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (hash << 5) - hash + text.charCodeAt(i);
      hash = hash & hash;
    }
    return `post_${Math.abs(hash)}`;
  }

  // Improved comment posting function
  async function postComment(post) {
    try {
      // Find and click the comment button to open comment box
      const commentBtn = post.querySelector(
        'button[aria-label*="Comment"], ' +
          'button[data-control-name*="comment"], ' +
          "button.comments-comment-box__submit-button, " +
          ".comment-button"
      );

      if (!commentBtn) {
        console.log("Comment button not found");
        return false;
      }

      // Click to open comment section
      commentBtn.click();
      await delay(1500, 2500);

      // Look for the comment input field - LinkedIn has multiple possible selectors
      let commentInput = post.querySelector(
        '.ql-editor[contenteditable="true"], ' +
          '.comments-comment-box__editor[contenteditable="true"], ' +
          ".comment-texteditor__contenteditable, " +
          ".comments-comment-box__editor-content, " +
          'div[contenteditable="true"].ql-editor, ' +
          'div[role="textbox"][contenteditable="true"]'
      );

      // If not found in post, try document level
      if (!commentInput) {
        commentInput = document.querySelector(
          '.ql-editor[contenteditable="true"], ' +
            '.comments-comment-box__editor[contenteditable="true"], ' +
            ".comment-texteditor__contenteditable"
        );
      }

      if (!commentInput) {
        console.log("Comment input not found");
        // Try to close comment section
        const cancelBtn = post.querySelector(
          'button[aria-label="Cancel"], button[data-control-name="cancel"]'
        );
        if (cancelBtn) cancelBtn.click();
        return false;
      }

      // Focus and clear the input
      commentInput.focus();
      await delay(500, 1000);

      // Clear any existing text
      commentInput.textContent = "";

      // Type the comment - multiple methods to ensure it works
      const commentText = "Great post! 👍";

      // Method 1: Direct textContent
      commentInput.textContent = commentText;

      // Method 2: Dispatch input events
      commentInput.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          cancelable: true,
          inputType: "insertText",
        })
      );

      // Method 3: Key events
      commentInput.dispatchEvent(
        new KeyboardEvent("keydown", { key: "a", bubbles: true })
      );
      commentInput.dispatchEvent(
        new KeyboardEvent("keyup", { key: "a", bubbles: true })
      );

      await delay(1000, 1500);

      // Look for the post/submit button
      let postButton = post.querySelector(
        "button.comments-comment-box__submit-button, " +
          'button[data-control-name="submit_comment"], ' +
          'button[aria-label*="Post"], ' +
          "button.artdeco-button--primary"
      );

      // If not found in post, try document level
      if (!postButton || postButton.disabled) {
        postButton = document.querySelector(
          "button.comments-comment-box__submit-button:not([disabled]), " +
            'button[data-control-name="submit_comment"]:not([disabled]), ' +
            'button[aria-label*="Post"]:not([disabled])'
        );
      }

      if (!postButton || postButton.disabled) {
        console.log("Post button not found or disabled");
        // Check if comment is too short or invalid
        if (commentInput.textContent.length < 1) {
          console.log("Comment text was not inserted properly");
        }

        // Cancel and close
        const cancelBtn =
          post.querySelector(
            'button[aria-label="Cancel"], button[data-control-name="cancel"]'
          ) ||
          document.querySelector(
            'button[aria-label="Cancel"], button[data-control-name="cancel"]'
          );
        if (cancelBtn) cancelBtn.click();
        await delay(1000, 2000);
        return false;
      }

      // Click the post button
      postButton.click();
      console.log("Clicked post button");
      await delay(2000, 3000);

      // Verify comment was posted by looking for it in the comments
      const commentPosted = await verifyCommentPosted(post, commentText);

      if (commentPosted) {
        console.log("Comment verified as posted");
        return true;
      } else {
        console.log("Comment may not have been posted");
        return false;
      }
    } catch (error) {
      console.log("Error posting comment:", error);
      // Clean up on error
      try {
        const cancelBtn =
          post.querySelector(
            'button[aria-label="Cancel"], button[data-control-name="cancel"]'
          ) ||
          document.querySelector(
            'button[aria-label="Cancel"], button[data-control-name="cancel"]'
          );
        if (cancelBtn) cancelBtn.click();
      } catch (cleanupError) {
        console.log("Cleanup error:", cleanupError);
      }
      return false;
    }
  }

  // Verify comment was actually posted
  async function verifyCommentPosted(post, commentText) {
    return new Promise((resolve) => {
      const timeout = setTimeout(() => resolve(false), 5000);

      const observer = new MutationObserver(() => {
        // Look for our comment in the post's comments section
        const comments = post.querySelectorAll(
          ".comments-comment-item, .feed-shared-comment"
        );
        for (const comment of comments) {
          const text = comment.textContent || "";
          if (
            text.includes(commentText) ||
            text.includes("Great post") ||
            text.includes("👍")
          ) {
            observer.disconnect();
            clearTimeout(timeout);
            resolve(true);
            return;
          }
        }
      });

      observer.observe(post, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    });
  }

  // Main engagement loop
  while (shouldContinue()) {
    // Get all visible posts
    const posts = Array.from(
      document.querySelectorAll(".feed-shared-update-v2")
    ).filter((post) => {
      return post.offsetParent !== null; // Only visible posts
    });

    if (posts.length === 0) {
      await scrollAndWait();
      continue;
    }

    let newPostsFound = false;

    for (const post of posts) {
      // Get post identifier
      const postId = getPostIdentifier(post);

      // Skip if we've already engaged with this post
      if (engagedPosts.has(postId)) {
        continue;
      }

      newPostsFound = true;
      engagedPosts.add(postId);

      // Scroll post into view
      post.scrollIntoView({ behavior: "smooth", block: "center" });
      await delay(1000, 2000);

      // Try to like
      if (liked < targetLikes) {
        const likeBtn = post.querySelector(
          'button[aria-label*="Like"][aria-pressed="false"], ' +
            'button[aria-label*="React"][aria-pressed="false"], ' +
            'button.react-button[aria-pressed="false"], ' +
            'button[data-control-name*="like"]'
        );

        if (likeBtn && likeBtn.getAttribute("aria-pressed") === "false") {
          try {
            likeBtn.click();
            liked++;
            sendProgress();
            console.log(`Liked post ${liked}/${targetLikes}`);
            await delay(2000, 4000);
          } catch (e) {
            console.log("Could not like post:", e);
          }
        }
      }

      // Try to comment
      if (commented < targetComments) {
        const commentSuccessful = await postComment(post);
        if (commentSuccessful) {
          commented++;
          sendProgress();
          console.log(`Commented on post ${commented}/${targetComments}`);
        }

        // Wait after comment attempt
        await delay(3000, 5000);
      }

      // Check if we've reached targets
      if (!shouldContinue()) {
        break;
      }

      await delay(2000, 3000);
    }

    // Scroll to load more posts only if we need more engagement
    if (shouldContinue()) {
      if (newPostsFound) {
        await scrollAndWait();
        await delay(1000, 2000);
      } else {
        // If no new posts found, scroll further
        window.scrollBy(0, 1500);
        await delay(2000, 3000);
      }
    }
  }

  console.log(`Engagement complete: Liked ${liked}, Commented ${commented}`);
  return { liked, commented };
}

// Message listener
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "startProfileScraping") {
    handleProfileScraping(message.urls);
  } else if (message.action === "startFeedEngagement") {
    handleFeedEngagement(message.likeCount, message.commentCount);
  }
});
