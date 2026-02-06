export const CALLSIGN_KEY = "sameship.callsign";
export const GUEST_ID_KEY = "sameship.id";

export const getCallsign = () => {
  if (typeof window === "undefined") {
    return null;
  }
  return localStorage.getItem(CALLSIGN_KEY);
};

export const ensureGuestId = () => {
  if (typeof window === "undefined") {
    return null;
  }
  let id = localStorage.getItem(GUEST_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(GUEST_ID_KEY, id);
  }
  return id;
};
