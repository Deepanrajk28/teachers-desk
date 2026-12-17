import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';
import { uid } from './PaperModel';

const MAX_SIDE = 2200; // big enough to read handwriting, small enough to be quick

// Fixes the phone's rotation flag and shrinks very large photos.
export async function prepare(asset) {
  const long = Math.max(asset.width || 0, asset.height || 0);
  const actions = [];
  if (long > MAX_SIDE) actions.push({ resize: asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE } });
  const out = await ImageManipulator.manipulateAsync(asset.uri, actions, { compress: 0.92, format: ImageManipulator.SaveFormat.JPEG });
  return { id: uid(), uri: out.uri, width: out.width, height: out.height };
}

// Copies a page into the app's own folder so it is kept with the paper.
export async function keepPage(page) {
  const dir = `${FileSystem.documentDirectory}scans/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const to = `${dir}${uid()}.jpg`;
  await FileSystem.copyAsync({ from: page.uri, to });
  return { ...page, uri: to };
}