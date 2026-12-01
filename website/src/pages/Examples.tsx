import { CodeBlock } from '@/components/code/CodeBlock';
import { EXAMPLES } from '@/lib/constants';
import { FolderOpen } from 'lucide-react';

const counterCode = `import { createStore, useStore } from '@oxog/state';

const counterStore = createStore(
  { count: 0 },
  {
    increment: (state) => ({ count: state.count + 1 }),
    decrement: (state) => ({ count: state.count - 1 }),
    reset: () => ({ count: 0 }),
  }
);

function Counter() {
  const count = useStore(counterStore, (s) => s.count);
  const increment = useStore(counterStore, (s) => s.increment);
  const decrement = useStore(counterStore, (s) => s.decrement);
  const reset = useStore(counterStore, (s) => s.reset);

  return (
    <div>
      <h1>Count: {count}</h1>
      <button onClick={() => increment()}>+</button>
      <button onClick={() => decrement()}>-</button>
      <button onClick={() => reset()}>Reset</button>
    </div>
  );
}`;

const todoListCode = `import { useState, type FormEvent } from 'react';
import { createStore, useStore } from '@oxog/state';

type Todo = { id: number; text: string; done: boolean };

const todoStore = createStore(
  { todos: [] as Todo[] },
  {
    addTodo: (state, text: string) => ({
      todos: [...state.todos, { id: Date.now(), text, done: false }],
    }),
    toggleTodo: (state, id: number) => ({
      todos: state.todos.map((todo) =>
        todo.id === id ? { ...todo, done: !todo.done } : todo
      ),
    }),
    removeTodo: (state, id: number) => ({
      todos: state.todos.filter((todo) => todo.id !== id),
    }),
  }
);

function TodoList() {
  const todos = useStore(todoStore, (s) => s.todos);
  const [input, setInput] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (input.trim()) {
      todoStore.addTodo(input.trim());
      setInput('');
    }
  };

  return (
    <div>
      <form onSubmit={handleSubmit}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Add a todo..."
        />
        <button type="submit">Add</button>
      </form>

      <ul>
        {todos.map((todo) => (
          <li key={todo.id}>
            <input
              type="checkbox"
              checked={todo.done}
              onChange={() => todoStore.toggleTodo(todo.id)}
            />
            <span style={{ textDecoration: todo.done ? 'line-through' : 'none' }}>
              {todo.text}
            </span>
            <button onClick={() => todoStore.removeTodo(todo.id)}>Remove</button>
          </li>
        ))}
      </ul>
    </div>
  );
}`;

const dataFetchingCode = `import { useEffect } from 'react';
import { createStore, useStore } from '@oxog/state';

interface Post {
  id: number;
  title: string;
}

const postStore = createStore({
  posts: [] as Post[],
  loading: false,
  error: null as string | null,
});

// Async action: the partial state the promise resolves to is applied
const api = postStore.action('loadPosts', async () => {
  postStore.setState({ loading: true, error: null });
  try {
    const res = await fetch('https://jsonplaceholder.typicode.com/posts?_limit=5');
    const posts: Post[] = await res.json();
    return { posts, loading: false };
  } catch (error) {
    return { error: (error as Error).message, loading: false };
  }
});

function Posts() {
  const { posts, loading, error } = useStore(postStore);

  useEffect(() => {
    api.loadPosts();
  }, []);

  if (loading) return <p>Loading...</p>;
  if (error) return <p>Error: {error}</p>;
  return (
    <ul>
      {posts.map((post) => <li key={post.id}>{post.title}</li>)}
    </ul>
  );
}`;

const undoRedoCode = `import { createStore, history, useStore, type HistoryStore } from '@oxog/state';

interface Editor {
  text: string;
}

const base = createStore<Editor>({ text: '' }).use(history({ limit: 100 }));
const editorStore = base as typeof base & HistoryStore<Editor>;

function TextEditor() {
  const text = useStore(editorStore, (s) => s.text);
  const canUndo = useStore(editorStore, () => editorStore.canUndo());
  const canRedo = useStore(editorStore, () => editorStore.canRedo());

  return (
    <div>
      <textarea value={text} onChange={(e) => editorStore.setState({ text: e.target.value })} />
      <button disabled={!canUndo} onClick={() => editorStore.undo()}>Undo</button>
      <button disabled={!canRedo} onClick={() => editorStore.redo()}>Redo</button>
    </div>
  );
}`;

const vanillaCode = `// '@oxog/state/vanilla' has the same API without the React hooks (no react needed)
import { createStore } from '@oxog/state/vanilla';

const store = createStore(
  { count: 0 },
  {
    increment: (state) => ({ count: state.count + 1 }),
    decrement: (state) => ({ count: state.count - 1 }),
  }
);

const output = document.querySelector<HTMLSpanElement>('#count')!;
const render = (count: number) => {
  output.textContent = String(count);
};

// Update the DOM when count changes
render(store.getState().count);
store.subscribe((s) => s.count, render);

document.querySelector('#inc')!.addEventListener('click', () => store.increment());
document.querySelector('#dec')!.addEventListener('click', () => store.decrement());`;

const EXAMPLE_CODE: Record<string, { code: string; filename: string }> = {
  'Counter': { code: counterCode, filename: 'Counter.tsx' },
  'Todo List': { code: todoListCode, filename: 'TodoList.tsx' },
  'Data Fetching': { code: dataFetchingCode, filename: 'Posts.tsx' },
  'Undo/Redo': { code: undoRedoCode, filename: 'TextEditor.tsx' },
  'Vanilla JS': { code: vanillaCode, filename: 'main.ts' },
};

export function Examples() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold mb-4">Examples</h1>
        <p className="text-xl text-muted-foreground mb-8">
          Learn by example with common use cases
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          {EXAMPLES.map((section) => (
            <div key={section.category} className="mb-12">
              <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
                <FolderOpen className="w-6 h-6 text-primary" />
                {section.category}
              </h2>
              <div className="space-y-6">
                {section.items.map((item) => (
                  <div
                    key={item.href}
                    id={item.href.split('#')[1]}
                    className="scroll-mt-20"
                  >
                    <h3 className="text-xl font-semibold mb-2">{item.title}</h3>
                    {EXAMPLE_CODE[item.title] && (
                      <CodeBlock
                        code={EXAMPLE_CODE[item.title].code}
                        language="typescript"
                        filename={EXAMPLE_CODE[item.title].filename}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
