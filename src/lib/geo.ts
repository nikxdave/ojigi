export type Place = { latitude: number; longitude: number; city: string; country: string };

function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("Location is not available"));
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 5 * 60 * 1000,
    });
  });
}

/** Where the card is being scanned. Returns null if the user declines or it fails. */
export async function getPlace(): Promise<Place | null> {
  try {
    const pos = await currentPosition();
    const { latitude, longitude } = pos.coords;
    let city = "";
    let country = "";
    try {
      const res = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
      );
      if (res.ok) {
        const j = await res.json();
        city = j.city || j.locality || j.principalSubdivision || "";
        country = j.countryName || "";
      }
    } catch {
      // Keep coordinates even if the city lookup fails.
    }
    return { latitude, longitude, city, country };
  } catch {
    return null;
  }
}
