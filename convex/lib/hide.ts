/** Takes out what we typed, also in the encoded form it has inside a web address. */
export function hide(text: string, secrets: string[]): string {
  return secrets
    .filter((secret) => secret.length > 5)
    .flatMap((secret) => [secret, encodeURIComponent(secret), encodeURI(secret)])
    .reduce((hidden, secret) => hidden.replaceAll(secret, "[typed]"), text);
}
