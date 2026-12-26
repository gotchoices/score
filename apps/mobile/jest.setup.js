/* eslint-env jest */
// The camera and the QR drawing are native.
jest.mock('react-native-vision-camera', () => ({
  Camera: 'Camera',
  useCameraDevice: () => null,
  useCameraPermission: () => ({ hasPermission: true, requestPermission: async () => true }),
  useCodeScanner: options => options,
}));
jest.mock('react-native-qrcode-svg', () => 'QRCode');
