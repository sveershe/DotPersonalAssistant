const toast = document.querySelector("#toast");
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 3200);
}

const activeDate = new Date();
activeDate.setHours(0, 0, 0, 0);

function renderDate() {
  const dateOptions = { weekday: "long", month: "long", day: "numeric" };
  const shortDate = new Intl.DateTimeFormat("en", { month: "long", day: "numeric" }).format(activeDate);
  document.querySelector("#calendar-date").textContent = shortDate;
  document.querySelector("#today-label").textContent = activeDate.toLocaleDateString("en", dateOptions);
  document.querySelector("#now-line").hidden = activeDate.toDateString() !== new Date().toDateString();
  document.querySelectorAll(".all-day-chip").forEach((chip) => {
    chip.hidden = activeDate.toDateString() !== new Date().toDateString();
  });
}

function updateNowLine() {
  if (activeDate.toDateString() !== new Date().toDateString()) return;
  const now = new Date();
  const minutesSinceStart = (now.getHours() - 7) * 60 + now.getMinutes();
  const line = document.querySelector("#now-line");
  line.hidden = minutesSinceStart < 0 || minutesSinceStart > 12 * 60;
  if (!line.hidden) line.style.setProperty("--now-top", `${minutesSinceStart / 60 * 80}px`);
}

renderDate();
updateNowLine();
setInterval(updateNowLine, 60000);

document.querySelector("#previous-day").addEventListener("click", () => {
  activeDate.setDate(activeDate.getDate() - 1);
  renderDate();
  showToast(`Showing ${activeDate.toLocaleDateString("en", { weekday: "long" })}. Your demo schedule stays in view.`);
});
document.querySelector("#next-day").addEventListener("click", () => {
  activeDate.setDate(activeDate.getDate() + 1);
  renderDate();
  showToast(`Showing ${activeDate.toLocaleDateString("en", { weekday: "long" })}. Your demo schedule stays in view.`);
});
document.querySelector("#go-today").addEventListener("click", () => {
  activeDate.setTime(new Date().setHours(0, 0, 0, 0));
  renderDate();
  updateNowLine();
});

document.querySelectorAll(".view-button").forEach((button) => {
  button.addEventListener("click", () => {
    const agenda = button.dataset.view === "agenda";
    document.querySelector("#timeline-wrap").classList.toggle("agenda-mode", agenda);
    document.querySelectorAll(".view-button").forEach((item) => {
      const selected = item === button;
      item.classList.toggle("active", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
  });
});

const eventDialog = document.querySelector("#event-dialog");
document.querySelector("#add-event-button").addEventListener("click", () => eventDialog.showModal());

function formatTime(value) {
  const [hours, minutes] = value.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour = hours % 12 || 12;
  return `${hour}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

function attachEventDetails(eventElement) {
  const openDetails = () => {
    const title = eventElement.dataset.title;
    const detailDialog = document.querySelector("#event-detail-dialog");
    const isMeeting = eventElement.classList.contains("event-work");
    document.querySelector("#detail-title").textContent = title;
    document.querySelector("#detail-time").textContent = eventElement.dataset.time;
    document.querySelector("#detail-description").textContent = eventElement.dataset.detail || "Added to your day.";
    document.querySelector("#meeting-details").hidden = !isMeeting;
    if (isMeeting) {
      const noteKey = `dots-meeting-note-${title}`;
      document.querySelector("#meeting-notes").value = sessionStorage.getItem(noteKey) || "";
      document.querySelector("#save-notes-button").dataset.noteKey = noteKey;
    }
    detailDialog.showModal();
  };
  eventElement.addEventListener("click", openDetails);
  eventElement.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openDetails();
    }
  });
}

document.querySelectorAll(".event").forEach(attachEventDetails);
document.querySelector("#meeting-link-button").addEventListener("click", () => showToast("Meeting service connections are not enabled in this prototype."));
document.querySelector("#save-notes-button").addEventListener("click", (event) => {
  const noteKey = event.currentTarget.dataset.noteKey;
  sessionStorage.setItem(noteKey, document.querySelector("#meeting-notes").value);
  showToast("Your note is saved in this browser, separate from the AI summary.");
});

document.querySelector("#new-event-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const title = String(form.get("title")).trim();
  const time = String(form.get("time"));
  const duration = Number(form.get("duration"));
  const kind = String(form.get("kind"));
  const [hours, minutes] = time.split(":").map(Number);
  const start = hours + minutes / 60 - 7;

  if (!title || start < 0 || start >= 12) {
    showToast("Choose a time between 7:00 AM and 6:59 PM.");
    return;
  }

  const eventElement = document.createElement("article");
  eventElement.className = `event event-${kind}`;
  eventElement.tabIndex = 0;
  eventElement.style.setProperty("--start", start);
  eventElement.style.setProperty("--duration", duration / 60);
  eventElement.dataset.title = title;
  eventElement.dataset.time = `${formatTime(time)} · ${duration} min`;
  eventElement.dataset.detail = "Added just now. Dots has not shared or changed anything else.";
  const timeLabel = document.createElement("span");
  timeLabel.className = "event-time";
  timeLabel.textContent = `${formatTime(time)} · ${duration} min`;
  const titleLabel = document.createElement("strong");
  titleLabel.textContent = title;
  const metaLabel = document.createElement("span");
  metaLabel.className = "event-meta";
  metaLabel.textContent = `${kind[0].toUpperCase()}${kind.slice(1)} · added by you`;
  eventElement.append(timeLabel, titleLabel, metaLabel);
  document.querySelector("#schedule").append(eventElement);
  attachEventDetails(eventElement);
  eventDialog.close();
  event.currentTarget.reset();
  event.currentTarget.elements.time.value = "17:30";
  showToast(`“${title}” added to your day. This demo keeps it in this browser session.`);
});

let proposedFocusTime = "14:00";
let proposedGroceryTime = "17:15";

function showSuggestionResult(message) {
  document.querySelector("#approved-activity").hidden = false;
  document.querySelector("#approved-message").textContent = message;
  document.querySelector("#activity-count").textContent = String(document.querySelectorAll(".suggestion-item").length);
}

function openSuggestionEditor(kind) {
  const isFocus = kind === "focus";
  document.querySelector("#suggestion-edit-kind").value = kind;
  document.querySelector("#suggestion-edit-title").innerHTML = isFocus
    ? "Edit focus time<span class=\"heading-period\">.</span>"
    : "Edit grocery pickup<span class=\"heading-period\">.</span>";
  document.querySelector("#suggestion-edit-copy").textContent = isFocus
    ? "Choose an afternoon time. Your calendar will stay unchanged until you approve the suggestion."
    : "Choose a time after your appointment. Pickup will only move when you approve it.";
  document.querySelector("#suggestion-time").value = isFocus ? proposedFocusTime : proposedGroceryTime;
  document.querySelector("#suggestion-edit-dialog").showModal();
}

document.querySelector("#edit-focus-suggestion").addEventListener("click", () => openSuggestionEditor("focus"));
document.querySelector("#edit-grocery").addEventListener("click", () => openSuggestionEditor("grocery"));
document.querySelector("#suggestion-edit-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const kind = document.querySelector("#suggestion-edit-kind").value;
  const time = document.querySelector("#suggestion-time").value;
  const [hours, minutes] = time.split(":").map(Number);
  const selectedMinutes = hours * 60 + minutes;
  const earliestTime = kind === "grocery" ? 16 * 60 + 48 : 12 * 60;
  if (selectedMinutes < earliestTime || hours >= 19) {
    showToast(kind === "grocery"
      ? "Choose a grocery pickup time after your 4:48 PM appointment."
      : "Choose an afternoon focus time before 7:00 PM.");
    return;
  }

  if (kind === "focus") {
    proposedFocusTime = time;
    document.querySelector("#focus-proposal-note").textContent = `AI suggestion · edited to ${formatTime(time)} · nothing changed`;
    document.querySelector("#approve-suggestion").textContent = `Approve ${formatTime(time)}`;
  } else {
    proposedGroceryTime = time;
    document.querySelector("#grocery-suggestion-copy").textContent = `I noticed your appointment overlaps with grocery pickup. Would you like me to move pickup to ${formatTime(time)}?`;
    document.querySelector("#grocery-proposal-note").textContent = `AI suggestion · edited to ${formatTime(time)} · nothing has moved`;
  }
  document.querySelector("#suggestion-edit-dialog").close();
  showToast("Suggestion edited. Nothing has changed in your calendar yet.");
});

function resolveFocusSuggestion(result) {
  const suggestion = document.querySelector("#focus-suggestion");
  if (!suggestion) return;
  suggestion.remove();
  const message = result === "approve"
    ? `You approved moving tomorrow’s focus time to ${formatTime(proposedFocusTime)}. Calendar sync is not connected in this demo.`
    : result === "correct"
      ? "Got it. I’ll keep your focus time in the morning. Nothing was changed."
      : "Suggestion dismissed. Your focus time is unchanged.";
  showSuggestionResult(message);
  showToast(message);
}

function moveGroceryPickup() {
  const [hours, minutes] = proposedGroceryTime.split(":").map(Number);
  const start = hours + minutes / 60 - 7;
  const endTotal = hours * 60 + minutes + 55;
  const endTime = `${String(Math.floor(endTotal / 60)).padStart(2, "0")}:${String(endTotal % 60).padStart(2, "0")}`;
  const event = document.querySelector("#grocery-event");
  event.style.setProperty("--start", start);
  event.classList.remove("event-conflict-right");
  event.dataset.time = `${formatTime(proposedGroceryTime)} – ${formatTime(endTime)}`;
  event.dataset.detail = "Moved by you to after your appointment. No order has been placed.";
  event.querySelector(".event-time").textContent = `${formatTime(proposedGroceryTime)} – ${formatTime(endTime)}`;
  document.querySelector("#grocery-suggestion").remove();
  const message = `You moved grocery pickup to ${formatTime(proposedGroceryTime)}. No order has been placed.`;
  showSuggestionResult(message);
  showToast(message);
}

document.querySelector("#approve-suggestion").addEventListener("click", () => resolveFocusSuggestion("approve"));
document.querySelector("#correct-routine").addEventListener("click", () => resolveFocusSuggestion("correct"));
document.querySelector("#dismiss-suggestion").addEventListener("click", () => resolveFocusSuggestion("dismiss"));
document.querySelector("#approve-grocery").addEventListener("click", moveGroceryPickup);
document.querySelector("#dismiss-grocery").addEventListener("click", () => {
  document.querySelector("#grocery-suggestion").remove();
  showSuggestionResult("Suggestion dismissed. Your appointment and grocery pickup are unchanged.");
  showToast("Suggestion dismissed. Nothing in your calendar changed.");
});

function playBrief() {
  const brief = "Good morning, Maya. You have a report to finish this morning, lunch with Maya, and an appointment at 4. I have left your usual focus time open. I noticed grocery pickup overlaps with your appointment. Would you like me to move it to 5:15? Nothing will change unless you approve it.";
  document.querySelector("#greeting-message").textContent = "Your report comes first, then lunch with Maya and your 4 PM appointment. I noticed grocery pickup overlaps. Would you like me to help move it?";
  document.querySelectorAll('[data-title="Focus: quarterly report"], [data-title="Lunch with Maya"], [data-title="Appointment"], [data-title="Pick up groceries"]').forEach((event) => {
    event.classList.add("event-pointed");
    setTimeout(() => event.classList.remove("event-pointed"), 2400);
  });
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(brief));
    showToast("Your morning brief is playing.");
  } else {
    showToast(brief);
  }
}
document.querySelector("#brief-button").addEventListener("click", playBrief);
document.querySelector("#talk-button").addEventListener("click", playBrief);
document.querySelector("#robot-walkthrough").addEventListener("click", playBrief);

const robotPopover = document.querySelector("#robot-popover");
document.querySelector("#robot-avatar").addEventListener("click", () => {
  robotPopover.hidden = !robotPopover.hidden;
});
document.querySelector("#close-robot").addEventListener("click", () => {
  robotPopover.hidden = true;
});
document.querySelector("#robot-dismiss").addEventListener("click", () => {
  robotPopover.hidden = true;
});

const askInput = document.querySelector("#ask-input");
document.querySelector("#search-button").addEventListener("click", () => {
  askInput.placeholder = "Search events, places, or notes";
  askInput.focus();
});

document.querySelector("#ask-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const question = askInput.value.trim();
  if (!question) return;
  const normalized = question.toLowerCase();
  let answer = "I can help with your schedule. Try asking about a walk, meeting, or open time.";
  if (/walk|free|open|space/.test(normalized)) answer = "You have about 40 minutes open before lunch. A short walk fits, if you feel like it.";
  else if (/meeting|link|design|project/.test(normalized)) answer = "Your design check-in is at 12:10 PM and your project review is at 3:10 PM. Open either event for its details.";
  else if (/grocery|shop|pickup|buy/.test(normalized)) answer = "Grocery pickup is on your plan for 4:30 PM. Dots will always ask before placing or paying for an order.";
  else if (/focus|report|work/.test(normalized)) answer = "Your quarterly report has protected focus time from 8:10 to 9:50 AM.";
  document.querySelector("#ask-response").textContent = answer;
  askInput.value = "";
});

document.querySelector("#upgrade-button").addEventListener("click", () => document.querySelector("#plan-dialog").showModal());
document.querySelector("#plus-link").addEventListener("click", () => document.querySelector("#plan-dialog").showModal());
document.querySelector("#start-trial-button").addEventListener("click", () => {
  document.querySelector("#plan-dialog").close();
  showToast("This prototype is in demo mode. Subscription checkout is not connected.");
});
document.querySelector(".profile-button").addEventListener("click", () => showToast("Profile and connected accounts are represented in this demo."));
document.querySelector("#guide-menu").addEventListener("click", () => showToast("Your preferences and connected services would be managed here."));