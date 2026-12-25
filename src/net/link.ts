/** A two-way text channel to one other device. */
export interface Link {
  send(data: string): void;
  close(): void;
  onData: (data: string) => void;
  onClose: () => void;
}
