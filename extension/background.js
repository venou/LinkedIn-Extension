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

// Feed engagement function (injected into page)
async function engageWithFeed(targetLikes, targetComments) {
  let liked = 0;
  let commented = 0;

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

  // Main engagement loop
  while (liked < targetLikes || commented < targetComments) {
    const posts = document.querySelectorAll(".feed-shared-update-v2");

    if (posts.length === 0) {
      await scrollAndWait();
      continue;
    }

    for (const post of posts) {
      if (liked >= targetLikes && commented >= targetComments) {
        break;
      }

      // Scroll post into view
      post.scrollIntoView({ behavior: "smooth", block: "center" });
      await delay(1000, 2000);

      // Try to like
      if (liked < targetLikes) {
        const likeBtn = post.querySelector(
          'button[aria-label*="React"][aria-pressed="false"]'
        );
        if (likeBtn) {
          try {
            likeBtn.click();
            liked++;
            sendProgress();
            await delay(2000, 4000);
          } catch (e) {
            console.log("Could not like post:", e);
          }
        }
      }

      // Try to comment
      if (commented < targetComments) {
        try {
          // Click comment button to expand
          const commentBtn = post.querySelector(
            'button[aria-label*="Comment"]'
          );
          if (commentBtn) {
            commentBtn.click();
            await delay(1500, 2500);

            // Find comment box
            const commentBox = post.querySelector(
              '.ql-editor[contenteditable="true"]'
            );
            if (commentBox) {
              commentBox.focus();
              await delay(500, 1000);

              // Type comment
              commentBox.textContent = "CFBR";
              await delay(1000, 1500);

              // Find and click post button
              const postBtn = post.querySelector(
                'button.comments-comment-box__submit-button[type="submit"]'
              );
              if (postBtn && !postBtn.disabled) {
                postBtn.click();
                commented++;
                sendProgress();
                await delay(3000, 5000);
              }
            }
          }
        } catch (e) {
          console.log("Could not comment on post:", e);
        }
      }

      await delay(2000, 3000);
    }

    // Scroll to load more posts
    if (liked < targetLikes || commented < targetComments) {
      await scrollAndWait();
    }
  }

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
