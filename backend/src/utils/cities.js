// Cities offered in the weather widget (Uttar Pradesh), with coordinates for Open-Meteo
export const WEATHER_CITIES = [
  ['Aligarh', 'अलीगढ़', 27.88, 78.08], ['Lucknow', 'लखनऊ', 26.85, 80.95], ['Kanpur', 'कानपुर', 26.45, 80.33], ['Agra', 'आगरा', 27.18, 78.01],
  ['Varanasi', 'वाराणसी', 25.32, 82.97], ['Prayagraj', 'प्रयागराज', 25.44, 81.85], ['Meerut', 'मेरठ', 28.98, 77.71], ['Ghaziabad', 'ग़ाज़ियाबाद', 28.67, 77.45],
  ['Noida', 'नोएडा', 28.54, 77.39], ['Bareilly', 'बरेली', 28.37, 79.43], ['Moradabad', 'मुरादाबाद', 28.84, 78.77], ['Gorakhpur', 'गोरखपुर', 26.76, 83.37],
  ['Jhansi', 'झांसी', 25.45, 78.57], ['Mathura', 'मथुरा', 27.49, 77.67], ['Ayodhya', 'अयोध्या', 26.8, 82.2], ['Firozabad', 'फ़िरोज़ाबाद', 27.15, 78.4],
  ['Saharanpur', 'सहारनपुर', 29.96, 77.55], ['Etah', 'एटा', 27.56, 78.66], ['Hathras', 'हाथरस', 27.6, 78.05], ['Bulandshahr', 'बुलंदशहर', 28.41, 77.85],
  ['Muzaffarnagar', 'मुज़फ़्फ़रनगर', 29.47, 77.7], ['Shahjahanpur', 'शाहजहांपुर', 27.88, 79.91], ['Rampur', 'रामपुर', 28.8, 79.03], ['Mirzapur', 'मिर्ज़ापुर', 25.15, 82.57],
  ['Badaun', 'बदायूं', 28.03, 79.12], ['Kasganj', 'कासगंज', 27.81, 78.65], ['Etawah', 'इटावा', 26.78, 79.02], ['Sitapur', 'सीतापुर', 27.57, 80.68],
  ['Rae Bareli', 'रायबरेली', 26.23, 81.23], ['Azamgarh', 'आज़मगढ़', 26.07, 83.18],
].map(([name, hi, lat, lon]) => ({ name, hi, lat, lon }));

export const findCity = (name) => WEATHER_CITIES.find((c) => c.name.toLowerCase() === String(name || '').toLowerCase());
