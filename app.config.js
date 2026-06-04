/**
 * Bổ sung cấu hình động: Mapbox Maven trên Android cần secret Downloads (sk.…)
 * qua RNMAPBOX_MAPS_DOWNLOAD_TOKEN trên EAS / .env — xem docs/mapbox-castnow.md.
 * Nội dung tĩnh vẫn nằm trong app.json.
 */
module.exports = ({ config }) => {
  const dl = process.env.RNMAPBOX_MAPS_DOWNLOAD_TOKEN?.trim();
  if (!dl || !Array.isArray(config.plugins)) {
    return config;
  }

  const plugins = config.plugins.map((entry) => {
    if (Array.isArray(entry) && entry[0] === "@rnmapbox/maps") {
      return [
        "@rnmapbox/maps",
        {
          ...(entry[1] || {}),
          RNMapboxMapsDownloadToken: dl,
        },
      ];
    }
    return entry;
  });

  return { ...config, plugins };
};
