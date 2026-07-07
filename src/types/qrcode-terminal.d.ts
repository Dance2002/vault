declare module 'qrcode-terminal' {
  interface QROptions {
    small?: boolean;
  }
  function generate(input: string, opts?: QROptions, cb?: (qrcode: string) => void): void;
  export default { generate };
}
