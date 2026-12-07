interface ArrayCtor extends ArrayConstructor {
  isArray<T>(arg: T): arg is Extract<T, ReadonlyArray<unknown>>;
}

// biome-ignore lint: enhanced type definitions for Array constructor
declare const Array: ArrayCtor;

export interface AttributeUtilsOptions {
  caseInsensitive: boolean;
  parse: (value: string) => string[];
  serialize: (tokens: ReadonlyArray<string>) => string;
}

const DEFAULT_PARSER = (value: string): string[] => value.split(/\s+/);
const DEFAULT_SERIALIZER = (tokens: ReadonlyArray<string>): string => tokens.join(' ');

export function addAttributeToken(
  element: Element,
  name: string,
  token: string,
  options: Partial<AttributeUtilsOptions> = {},
): void {
  if (!isValid(element, name, token)) {
    return;
  }

  const value = element.getAttribute(name)?.trim();
  const { caseInsensitive, parse, serialize } = resolveOptions(options);
  const tokens = value ? parse(value).filter(Boolean) : [];

  if (!caseInsensitive) {
    const set = new Set(tokens);
    set.add(token);
    element.setAttribute(name, serialize([...set]));
    return;
  }

  const lower = token.toLowerCase();

  if (tokens.every((v) => v.toLowerCase() !== lower)) {
    tokens.push(token);
    element.setAttribute(name, serialize(tokens));
  }
}

export function removeAttributeToken(
  element: Element,
  name: string,
  token: string,
  options: Partial<AttributeUtilsOptions> = {},
): void {
  if (!isValid(element, name, token)) {
    return;
  }

  const value = element.getAttribute(name)?.trim();

  if (!value) {
    return;
  }

  const { caseInsensitive, parse, serialize } = resolveOptions(options);
  const original = parse(value).filter(Boolean);
  const originalLength = original.length;

  if (!originalLength) {
    return;
  }

  if (!caseInsensitive) {
    const set = new Set(original);
    set.delete(token);
    const newLength = set.size;

    if (newLength !== originalLength) {
      newLength ? element.setAttribute(name, serialize([...set])) : element.removeAttribute(name);
    }

    return;
  }

  const lower = token.toLowerCase();
  const filtered = original.filter((v) => v.toLowerCase() !== lower);
  const filteredLength = filtered.length;

  if (filteredLength !== originalLength) {
    filteredLength
      ? element.setAttribute(name, serialize(filtered))
      : element.removeAttribute(name);
  }
}

const snapshots = new WeakMap<Element, Map<string, string | null>>();

export function restoreAttributes(element_or_elements: Element | ReadonlyArray<Element>): void {
  for (const element of Array.isArray(element_or_elements)
    ? element_or_elements
    : [element_or_elements]) {
    const snapshot = snapshots.get(element);

    if (!snapshot) {
      continue;
    }

    for (const [name, value] of snapshot.entries()) {
      value === null ? element.removeAttribute(name) : element.setAttribute(name, value);
    }

    snapshots.delete(element);
  }
}

export function saveAttributes(
  element_or_elements: Element | ReadonlyArray<Element>,
  name_or_names: string | ReadonlyArray<string>,
): void {
  const names = Array.isArray(name_or_names) ? name_or_names : [name_or_names];

  for (const element of Array.isArray(element_or_elements)
    ? element_or_elements
    : [element_or_elements]) {
    let snapshot = snapshots.get(element);

    if (!snapshot) {
      snapshot = new Map<string, string | null>();
      snapshots.set(element, snapshot);
    }

    for (const name of names) {
      snapshot.set(name, element.getAttribute(name));
    }
  }
}

function isValid(element: Element, name: string, token: string): boolean {
  if (!(element instanceof Element)) {
    console.warn('Invalid element');
    return false;
  }

  try {
    document.createElement('div').setAttribute(name, '');
  } catch {
    console.warn(`Invalid attribute name: '${name}'`);
    return false;
  }

  if (typeof token !== 'string' || !token.trim()) {
    console.warn('Invalid token');
    return false;
  }

  return true;
}

function resolveOptions(options: Partial<AttributeUtilsOptions>): AttributeUtilsOptions {
  let { caseInsensitive = false, parse = DEFAULT_PARSER, serialize = DEFAULT_SERIALIZER } = options;

  if (typeof caseInsensitive !== 'boolean') {
    console.warn('Invalid caseInsensitive option. Fallback: false.');
    caseInsensitive = false;
  }

  if (typeof parse !== 'function') {
    console.warn('Invalid parser. Fallback: default parser (splits by whitespace).');
    parse = DEFAULT_PARSER;
  }

  if (typeof serialize !== 'function') {
    console.warn('Invalid serializer. Fallback: default serializer (joins by whitespace).');
    serialize = DEFAULT_SERIALIZER;
  }

  return { caseInsensitive, parse, serialize };
}
