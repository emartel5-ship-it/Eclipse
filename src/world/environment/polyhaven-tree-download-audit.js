/**
 * Turns Poly Haven's /files/{id} response into comparable GLTF download choices.
 * Includes external dependencies (usually textures) in the transfer estimate.
 */
export function getPolyHavenGltfDownloadOptions(files) {
  const gltfResolutions = files?.gltf ?? {};
  return Object.entries(gltfResolutions)
    .flatMap(([resolution, formats]) => {
      const model = formats?.gltf;
      if (!model?.url) return [];
      const dependencies = Object.entries(model.include ?? {}).map(([filePath, file]) => ({
        path: filePath,
        url: file.url ?? null,
        bytes: Number.isFinite(file.size) ? file.size : null,
        md5: file.md5 ?? null
      }));
      const dependencyBytesKnown = dependencies.every(file => Number.isFinite(file.bytes));
      const modelBytes = Number.isFinite(model.size) ? model.size : null;
      const totalBytes = modelBytes !== null && dependencyBytesKnown
        ? modelBytes + dependencies.reduce((sum, file) => sum + file.bytes, 0)
        : null;
      return [{
        resolution,
        url: model.url,
        modelBytes,
        dependencies,
        totalBytes,
        md5: model.md5 ?? null
      }];
    })
    .sort((a, b) => {
      if (a.totalBytes === null) return 1;
      if (b.totalBytes === null) return -1;
      return a.totalBytes - b.totalBytes;
    });
}

export function choosePolyHavenGltfDownload(options, maxTotalBytes) {
  if (!Number.isFinite(maxTotalBytes) || maxTotalBytes < 1) {
    throw new TypeError("maxTotalBytes must be a positive finite number.");
  }
  return options.find(option =>
    Number.isFinite(option.totalBytes) && option.totalBytes <= maxTotalBytes
  ) ?? null;
}
