/* eslint-disable @typescript-eslint/naming-convention -- these names are the vscode API's own */
// A small stand-in for the `vscode` module, so every src/*.ts file runs in plain Node (see register.ts).
// It implements only what src calls. When src starts using another vscode API, extend it here in the same PR.
type Listener<T> = (e: T) => unknown;
type Target = "global" | "workspace";

export interface Shown {
  kind: "info" | "warn" | "error" | "pick";
  message: string;
  items: string[];
  modal: boolean;
  /** Pickers with object items only: the items as given (items holds their labels). */
  choices?: { label: string; description?: string }[];
  matchOnDescription?: boolean;
}

export interface FakeStatusItem {
  text: string;
  tooltip: string;
  command?: string;
  visible: boolean;
}

class EventEmitter<T> {
  private listeners = new Set<Listener<T>>();
  event = (fn: Listener<T>) => {
    this.listeners.add(fn);
    return { dispose: () => this.listeners.delete(fn) };
  };
  dispose() {
    this.listeners.clear();
  }
  fire(e: T) {
    [...this.listeners].forEach((fn) => fn(e));
  }
}

const answers: unknown[] = [];
const globalValues: Record<string, unknown> = {};
const workspaceValues: Record<string, unknown> = {};
const configEvents = new EventEmitter<{ affectsConfiguration(section: string): boolean }>();

function fireChange(key: string) {
  configEvents.fire({ affectsConfiguration: (section) => section === `quranradio.${key}` || section === "quranradio" });
}

/** Records the call and answers with the next queued answer (undefined when the queue is empty, which means "dismissed"). */
function ask(kind: Shown["kind"], message: string, rest: unknown[]): Promise<unknown> {
  const options = rest.find((r) => typeof r === "object" && r !== null && !Array.isArray(r)) as { modal?: boolean } | undefined;
  fake.shown.push({ kind, message, items: rest.filter((r): r is string => typeof r === "string"), modal: options?.modal === true });
  return Promise.resolve(answers.shift());
}

/** Control object for tests. Call fake.reset() in beforeEach. */
export const fake = {
  /** Clears config, queued answers and recorded messages. Also forgets the status bar items. */
  reset() {
    answers.length = 0;
    fake.appName = "Visual Studio Code";
    fake.uriScheme = "vscode";
    fake.appRoot = "/usr/share/code/resources/app";
    fake.shown.length = 0;
    fake.updates.length = 0;
    fake.commands.clear();
    fake.statusItems.length = 0;
    for (const k of Object.keys(globalValues)) {
      delete globalValues[k];
    }
    for (const k of Object.keys(workspaceValues)) {
      delete workspaceValues[k];
    }
  },
  /** Queues what the user will do next: each message or picker consumes one, undefined (or an empty queue) dismisses it. */
  answer(...values: unknown[]) {
    answers.push(...values);
  },
  /** What vscode.env.appName returns. reset() restores the default. */
  appName: "Visual Studio Code",
  uriScheme: "vscode",
  appRoot: "/usr/share/code/resources/app",
  shown: [] as Shown[],
  /** Every config.update call, in order. */
  updates: [] as { key: string; value: unknown; target: Target }[],
  /** Sets a user setting the way the user would, then fires onDidChangeConfiguration. */
  async setConfig(key: string, value: unknown, target: Target = "global") {
    (target === "global" ? globalValues : workspaceValues)[key] = value;
    fireChange(key);
  },
  /** Sets a setting without firing a change event (initial state before the code under test starts). */
  presetConfig(key: string, value: unknown, target: Target = "global") {
    (target === "global" ? globalValues : workspaceValues)[key] = value;
  },
  statusItems: [] as FakeStatusItem[],
  commands: new Map<string, (...args: unknown[]) => unknown>(),
  /** A stand-in for ExtensionContext.globalState. `failNext()` makes the next update reject. */
  globalState(initial: Record<string, unknown> = {}) {
    const data = { ...initial };
    let failing = false;
    return {
      data,
      get: (key: string) => data[key],
      update: (key: string, value: unknown): Promise<void> => {
        if (failing) {
          failing = false;
          return Promise.reject(new Error("disk full"));
        }
        data[key] = value;
        return Promise.resolve();
      },
      failNext: () => {
        failing = true;
      },
    };
  },
  /** Lets pending promise callbacks (the .then chains behind a notification) finish. */
  async settle() {
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setImmediate(r));
    }
  },
};

const configuration = () => ({
  get: (key: string) => (key in workspaceValues ? workspaceValues[key] : globalValues[key]),
  inspect: (key: string) => ({ key, globalValue: globalValues[key], workspaceValue: workspaceValues[key] }),
  update: async (key: string, value: unknown, target?: number) => {
    const where: Target = target === 2 ? "workspace" : "global";
    fake.updates.push({ key, value, target: where });
    (where === "global" ? globalValues : workspaceValues)[key] = value;
    fireChange(key);
  },
});

/** What `require("vscode")` returns in unit tests. */
export const vscodeApi = {
  __esModule: true,
  EventEmitter,
  Disposable: { from: (...items: { dispose(): unknown }[]) => ({ dispose: () => items.forEach((i) => i.dispose()) }) },
  ConfigurationTarget: { Global: 1, Workspace: 2, WorkspaceFolder: 3 },
  StatusBarAlignment: { Left: 1, Right: 2 },
  ProgressLocation: { SourceControl: 1, Window: 10, Notification: 15 },
  env: {
    get appName() { return fake.appName; },
    get uriScheme() { return fake.uriScheme; },
    get appRoot() { return fake.appRoot; },
  },
  window: {
    showInformationMessage: (message: string, ...rest: unknown[]) => ask("info", message, rest),
    showWarningMessage: (message: string, ...rest: unknown[]) => ask("warn", message, rest),
    showErrorMessage: (message: string, ...rest: unknown[]) => ask("error", message, rest),
    showQuickPick: (items: (string | { label: string; description?: string })[], options?: { placeHolder?: string; matchOnDescription?: boolean }) => {
      const objects = items.filter((i): i is { label: string; description?: string } => typeof i !== "string");
      fake.shown.push({
        kind: "pick",
        message: options?.placeHolder ?? "",
        items: items.map((i) => (typeof i === "string" ? i : i.label)),
        modal: false,
        choices: objects.length ? objects : undefined,
        matchOnDescription: options?.matchOnDescription,
      });
      const answer = answers.shift();
      // a test answers with the label; the extension gets the item object back, like VS Code does
      return Promise.resolve(typeof answer === "string" && objects.length ? objects.find((i) => i.label === answer) : answer);
    },
    createStatusBarItem: () => {
      const item = {
        text: "",
        tooltip: "",
        command: undefined as string | undefined,
        visible: false,
        show() {
          item.visible = true;
        },
        hide() {
          item.visible = false;
        },
        dispose() {
          item.visible = false;
        },
      };
      fake.statusItems.push(item);
      return item;
    },
    withProgress: (_options: unknown, task: (progress: unknown, token: unknown) => Thenable<unknown>) =>
      task({ report: () => undefined }, { isCancellationRequested: false, onCancellationRequested: () => ({ dispose: () => undefined }) }),
    createOutputChannel: () => ({ appendLine: () => undefined, dispose: () => undefined }),
  },
  workspace: {
    getConfiguration: configuration,
    onDidChangeConfiguration: configEvents.event,
  },
  commands: {
    registerCommand: (id: string, fn: (...args: unknown[]) => unknown) => {
      fake.commands.set(id, fn);
      return { dispose: () => fake.commands.delete(id) };
    },
  },
};
