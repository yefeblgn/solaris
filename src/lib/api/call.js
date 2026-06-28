import { api as client } from './client';

export async function getIceConfig() {
  const { data } = await client.get('/call/ice-config');
  return data.ice_servers;
}
