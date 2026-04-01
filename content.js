function getMainVideo() {
  const videos = Array.from(document.querySelectorAll("video"));
  if (!videos.length) return null;

  let best = videos[0];
  for (const video of videos) {
    if ((video.duration || 0) > (best.duration || 0)) {
      best = video;
    }
  }
  return best;
}

function formatSeconds(sec) {
  const s = Math.floor(sec % 60);
  const m = Math.floor((sec / 60) % 60);
  const h = Math.floor(sec / 3600);

  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

async function getVideoInfo() {
  let tries = 0;
  const maxTries = 10;
  while (tries < maxTries) {
      const video = getMainVideo();

      if (video) {
        return {
          found: true,
          currentTime: Math.floor(video.currentTime || 0),
          formattedTime: formatSeconds(video.currentTime || 0),
          duration: Math.floor(video.duration || 0)
        };
      }

      tries++;
      await new Promise((resolve) => setTimeout(resolve, 300));
  }

  return {
    found: false,
    currentTime: 0,
    formattedTime: "0:00",
    duration: 0
  };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "GET_VIDEO_INFO") {
    getVideoInfo().then(sendResponse);
    return true;
  }

  if (message?.type === "SEEK_TO_TIME") {
    const video = getMainVideo();
    if (!video) {
      sendResponse({ ok: false, error: "Видео не найдено" });
      return true;
    }

    video.currentTime = Number(message.seconds || 0);
    video.play().catch(() => {});
    sendResponse({ ok: true });
    return true;
  }
});

function seekFromUrlParam() {
  const url = new URL(window.location.href);
  const secondsParam = url.searchParams.get("vbnote");
  if (!secondsParam) return;

  const seconds = Number(secondsParam);
  if (Number.isNaN(seconds)) return;

  let tries = 0;
  const maxTries = 40;

  const timer = setInterval(() => {
    const video = getMainVideo();
    tries++;

    if (video) {
      video.currentTime = seconds;
      clearInterval(timer);
    }

    if (tries >= maxTries) {
      clearInterval(timer);
    }
  }, 500);
}

seekFromUrlParam();