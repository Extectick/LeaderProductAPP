declare module 'react-dom' {
  export function createPortal(children: any, container: Element | DocumentFragment): any;
  export function flushSync<T>(callback: () => T): T;
  const ReactDOM: {
    createPortal: typeof createPortal;
  };
  export default ReactDOM;
}

