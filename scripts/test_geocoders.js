async function testGeocoding(query) {
  console.log(`\n=== Testing Geocoding for: "${query}" ===`);
  
  // 1. Nominatim
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=jp&limit=1`;
    const res = await fetch(url, { headers: { 'User-Agent': 'CoNavi-App/1.0' } });
    const data = await res.json();
    if (data && data.length > 0) {
      console.log('Nominatim SUCCESS:', { lat: data[0].lat, lon: data[0].lon, name: data[0].display_name });
      return;
    } else {
      console.log('Nominatim: 0 results');
    }
  } catch (e) {
    console.log('Nominatim Error:', e.message);
  }

  // 2. Wikipedia API
  try {
    const wikiUrl = `https://ja.wikipedia.org/w/api.php?action=query&prop=coordinates&titles=${encodeURIComponent(query)}&format=json&origin=*`;
    const res = await fetch(wikiUrl);
    const data = await res.json();
    const pages = data.query?.pages;
    if (pages) {
      const pageId = Object.keys(pages)[0];
      if (pageId !== '-1' && pages[pageId].coordinates) {
        const coord = pages[pageId].coordinates[0];
        console.log('Wikipedia API SUCCESS:', { lat: coord.lat, lon: coord.lon, title: pages[pageId].title });
        return;
      } else {
        console.log('Wikipedia: no coordinates or page not found');
      }
    }
  } catch (e) {
    console.log('Wikipedia Error:', e.message);
  }

  // 3. 国土地理院 API
  try {
    const gsiUrl = `https://msearch.gsi.go.jp/msearch/msearch.php?q=${encodeURIComponent(query)}`;
    const res = await fetch(gsiUrl);
    const data = await res.json();
    if (data && data.length > 0 && data[0].geometry) {
      const coords = data[0].geometry.coordinates; // [lng, lat]
      console.log('GSI API SUCCESS:', { lat: coords[1], lon: coords[0], title: data[0].properties?.title });
      return;
    } else {
      console.log('GSI: 0 results');
    }
  } catch (e) {
    console.log('GSI Error:', e.message);
  }

  console.log('All failed for:', query);
}

async function run() {
  await testGeocoding('サンシャイン60');
  await testGeocoding('虎ノ門ヒルズ');
  await testGeocoding('東京ビッグサイト');
  await testGeocoding('渋谷ヒカリエ');
  await testGeocoding('あべのハルカス');
  await testGeocoding('東京ドームシティ');
  await testGeocoding('幕張メッセ');
  await testGeocoding('パルコ');
  await testGeocoding('東京ディズニーランド');
}

run();
