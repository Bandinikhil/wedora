// Only preloaded by the disposable vendor discovery test.
const original = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname !== "places.googleapis.com") return original(input, init);
  const req = new Request(input, init);
  if (
    req.method !== "POST" ||
    url.pathname !== "/v1/places:searchText" ||
    req.headers.get("x-goog-api-key") !== "places_test_key" ||
    !req.headers.get("x-goog-fieldmask")?.includes("places.id")
  )
    return new Response(null, { status: 403 });
  const query = await req.json();
  return Response.json({
    places:
      query.textQuery === "Florists in Jaipur"
        ? [
            {
              id: "demo_place_1",
              displayName: { text: "Garden Flowers" },
              formattedAddress: "Market Road",
              googleMapsUri: "https://maps.google.com/",
              nationalPhoneNumber: "5555555555",
              websiteUri: "https://example.com/",
            },
          ]
        : [],
  });
};
