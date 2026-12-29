// Browsers only give out a location on a secure (https) page.
export const locationAvailable = () => window.isSecureContext && 'geolocation' in navigator;

const PROBLEMS = {
  1: 'Location access is blocked. Allow it for this site in your browser settings, then try again.',
  2: 'Your location could not be found. Turn on location on this device, then try again.',
  3: 'Finding your location took too long. Please try again.',
};

// Where this device is now: { latitude, longitude, accuracy } with the accuracy in metres.
export function currentPosition() {
  if (!locationAvailable()) return Promise.reject(new Error('Your location can only be checked when the ERP is opened with https. Please tell HR.'));
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }),
      (err) => reject(new Error(PROBLEMS[err.code] || PROBLEMS[2])),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  });
}
