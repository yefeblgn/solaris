

export const SUPPORTED_VERSIONS = [
  
  { id: '1.21',    label: '1.21',    status: 'ready',       wave: 1,   loader: 'fabric', betaOnly: false },
  { id: '1.21.1',  label: '1.21.1',  status: 'ready',       wave: 1,   loader: 'fabric', betaOnly: false },
  { id: '1.21.4',  label: '1.21.4',  status: 'ready',       wave: 1,   loader: 'fabric', betaOnly: false },

  { id: '1.21.8',  label: '1.21.8',  status: 'ready',       wave: 1,   loader: 'fabric', betaOnly: false },
];

export const READY_VERSIONS = SUPPORTED_VERSIONS.filter((v) => v.status === 'ready');

export function findVersion(id) {
  return SUPPORTED_VERSIONS.find((v) => v.id === id) || null;
}

export function isVersionReady(id) {
  const v = findVersion(id);
  return v ? v.status === 'ready' : false;
}

export function isBetaVersion(id) {
  const v = findVersion(id);
  return v ? v.betaOnly === true : false;
}
