
import { lookup } from 'minecraft-lookup';

export async function getPlayerSkinUrls(username) {
  try {
    const skinData = await lookup.skin(username);
    return {
      view: skinData?.view,
      download: skinData?.download,
    };
  } catch (error) {
    console.warn(`Failed to fetch skin for ${username}:`, error);
    return null;
  }
}

export async function getPlayerHeadUrls(username) {
  try {
    const headData = await lookup.head(username);
    return {
      head: headData?.head,
      helmet: headData?.helmet,
    };
  } catch (error) {
    console.warn(`Failed to fetch head for ${username}:`, error);
    return null;
  }
}

export async function getPlayerInfo(username) {
  try {
    const userData = await lookup.user(username);
    return {
      uuid: userData?.id,
      name: userData?.name,
    };
  } catch (error) {
    console.warn(`Failed to fetch player info for ${username}:`, error);
    return null;
  }
}

export async function getPlayerOptiFinesCape(username) {
  try {
    const capeData = await lookup.ofCape(username);
    return capeData?.url || null;
  } catch (error) {
    console.warn(`Failed to fetch OptiFine cape for ${username}:`, error);
    return null;
  }
}
