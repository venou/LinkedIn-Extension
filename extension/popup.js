// DOM Elements
const getTabBtn = document.getElementById("getTabBtn");
const tabStatus = document.getElementById("tabStatus");

const scrapeBtn = document.getElementById("scrapeBtn");
const profileUrls = document.getElementById("profileUrls");
const scrapeStatus = document.getElementById("scrapeStatus");

const engageBtn = document.getElementById("engageBtn");
const likeCount = document.getElementById("likeCount");
const commentCount = document.getElementById("commentCount");
const engageStatus = document.getElementById("engageStatus");
const engageCounter = document.getElementById("engageCounter");
const likedCount = document.getElementById("likedCount");
const commentedCount = document.getElementById("commentedCount");

// Section 1: Get Current Tab Title
getTabBtn.addEventListener("click", async () => {
  try {
    tabStatus.textContent = "Fetching tab title...";
    tabStatus.className = "status progress";

    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (tab && tab.title) {
      tabStatus.textContent = `Title: ${tab.title}`;
      tabStatus.className = "status success";
    } else {
      tabStatus.textContent = "Could not retrieve tab title";
      tabStatus.className = "status error";
    }
  } catch (error) {
    tabStatus.textContent = `Error: ${error.message}`;
    tabStatus.className = "status error";
  }
});

// Section 2: LinkedIn Profile Scraping
scrapeBtn.addEventListener("click", async () => {
  const urls = profileUrls.value
    .split(",")
    .map((url) => url.trim())
    .filter((url) => url.length > 0);

  if (urls.length < 3) {
    scrapeStatus.textContent =
      "Please provide at least 3 LinkedIn profile URLs";
    scrapeStatus.className = "status error";
    return;
  }

  const validUrls = urls.filter(
    (url) =>
      url.includes("linkedin.com/in/") || url.includes("linkedin.com/company/")
  );

  if (validUrls.length < 3) {
    scrapeStatus.textContent = "At least 3 valid LinkedIn URLs required";
    scrapeStatus.className = "status error";
    return;
  }

  scrapeBtn.disabled = true;
  scrapeStatus.textContent = "Starting profile scraping...";
  scrapeStatus.className = "status progress";

  try {
    chrome.runtime.sendMessage({
      action: "startProfileScraping",
      urls: validUrls,
    });

    // Listen for progress updates
    const progressListener = (message) => {
      if (message.action === "scrapingProgress") {
        scrapeStatus.textContent = `Profile ${message.current}/${message.total}: ${message.status}`;
        scrapeStatus.className = "status progress";
      } else if (message.action === "scrapingComplete") {
        scrapeStatus.textContent = `✓ Completed! ${message.success}/${message.total} profiles scraped successfully`;
        scrapeStatus.className = "status success";
        scrapeBtn.disabled = false;
        chrome.runtime.onMessage.removeListener(progressListener);
      } else if (message.action === "scrapingError") {
        scrapeStatus.textContent = `Error: ${message.error}`;
        scrapeStatus.className = "status error";
        scrapeBtn.disabled = false;
        chrome.runtime.onMessage.removeListener(progressListener);
      }
    };

    chrome.runtime.onMessage.addListener(progressListener);
  } catch (error) {
    scrapeStatus.textContent = `Error: ${error.message}`;
    scrapeStatus.className = "status error";
    scrapeBtn.disabled = false;
  }
});

// Section 3: LinkedIn Feed Engagement - Enable/Disable Button
function validateEngagementInputs() {
  const likes = parseInt(likeCount.value);
  const comments = parseInt(commentCount.value);

  const isValid =
    likes > 0 && comments > 0 && !isNaN(likes) && !isNaN(comments);
  engageBtn.disabled = !isValid;
}

likeCount.addEventListener("input", validateEngagementInputs);
commentCount.addEventListener("input", validateEngagementInputs);

engageBtn.addEventListener("click", async () => {
  const likes = parseInt(likeCount.value);
  const comments = parseInt(commentCount.value);

  engageBtn.disabled = true;
  engageCounter.style.display = "flex";
  likedCount.textContent = "0";
  commentedCount.textContent = "0";
  engageStatus.textContent = "Starting feed engagement...";
  engageStatus.className = "status progress";

  try {
    chrome.runtime.sendMessage({
      action: "startFeedEngagement",
      likeCount: likes,
      commentCount: comments,
    });

    // Listen for progress updates
    const engageListener = (message) => {
      if (message.action === "engagementProgress") {
        likedCount.textContent = message.liked;
        commentedCount.textContent = message.commented;
        engageStatus.textContent = `Liked: ${message.liked}/${likes} | Commented: ${message.commented}/${comments}`;
        engageStatus.className = "status progress";
      } else if (message.action === "engagementComplete") {
        engageStatus.textContent = `✓ Completed! Liked: ${message.liked}, Commented: ${message.commented}`;
        engageStatus.className = "status success";
        engageBtn.disabled = false;
        chrome.runtime.onMessage.removeListener(engageListener);
      } else if (message.action === "engagementError") {
        engageStatus.textContent = `Error: ${message.error}`;
        engageStatus.className = "status error";
        engageBtn.disabled = false;
        chrome.runtime.onMessage.removeListener(engageListener);
      }
    };

    chrome.runtime.onMessage.addListener(engageListener);
  } catch (error) {
    engageStatus.textContent = `Error: ${error.message}`;
    engageStatus.className = "status error";
    engageBtn.disabled = false;
  }
});
