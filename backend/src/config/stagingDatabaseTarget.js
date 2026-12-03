export const STAGING_DATABASE_NAME = 'mednexora_staging';
export const STAGING_DATABASE_HOSTNAME = 'cluster0.ccfmuuq.mongodb.net';
export const STAGING_RAILWAY_TARGET = Object.freeze({
  projectId: '99479a36-f669-461f-ab58-38275adcf2f1',
  environmentId: '72547f66-1e75-438d-a7e8-3e1cb3bda23d',
  serviceId: '4cbd6830-66ae-403c-a53d-8d00239d8d31',
  projectName: 'steadfast-energy',
  environmentName: 'staging',
  serviceName: 'MEDNEXORA-STAGING-API',
});

export function isApprovedStagingRailwayRuntime(values = {}) {
  return values.appEnv === 'staging'
    && values.projectId === STAGING_RAILWAY_TARGET.projectId
    && values.environmentId === STAGING_RAILWAY_TARGET.environmentId
    && values.serviceId === STAGING_RAILWAY_TARGET.serviceId
    && values.projectName === STAGING_RAILWAY_TARGET.projectName
    && values.environmentName === STAGING_RAILWAY_TARGET.environmentName
    && values.serviceName === STAGING_RAILWAY_TARGET.serviceName;
}

export function isApprovedStagingMongoUri(value) {
  if (typeof value !== 'string' || !value.trim()) return false;

  try {
    const parsed = new URL(value.trim());
    const databaseName = decodeURIComponent(parsed.pathname.slice(1));
    return parsed.protocol === 'mongodb+srv:'
      && parsed.hostname === STAGING_DATABASE_HOSTNAME
      && !parsed.port
      && databaseName === STAGING_DATABASE_NAME
      && !parsed.hash;
  } catch {
    return false;
  }
}
