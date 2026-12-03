declare module "mammoth" {
  export interface ExtractRawTextInput {
    buffer?: Buffer;
    path?: string;
  }

  export interface ExtractRawTextResult {
    value: string;
    messages: unknown[];
  }

  export function extractRawText(
    input: ExtractRawTextInput
  ): Promise<ExtractRawTextResult>;

  const mammoth: {
    extractRawText: typeof extractRawText;
  };

  export default mammoth;
}
