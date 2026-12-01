import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const signatureCode = `function validate<TState>(options: ValidateOptions<TState>): Plugin<TState>

interface ValidateOptions<T> {
  schema: ZodLikeSchema | YupLikeSchema | ((state: T) => boolean | ValidationResult | ValidationError[]);
  on?: 'change' | 'commit' | 'manual'; // default 'change'; 'commit' behaves like 'manual'
  onError?: (errors: ValidationError[]) => void;
  throwOnError?: boolean;               // validate() throws on failure
  paths?: Array<keyof T>;               // only validate these keys
  name?: string;                        // plugin name (default 'validate')
}

interface ValidationError { path: string[]; message: string; rule?: string; value?: unknown }
interface ValidationResult { valid: boolean; errors: ValidationError[] }

// Methods added to the store
interface ValidationAPI {
  validate(): ValidationResult;
  isValid(): boolean;          // true while there are no recorded errors
  getErrors(): ValidationError[];
  clearErrors(): void;
}`;

const basicUsageCode = `import { createStore, validate, type ValidationAPI } from '@oxog/state';

const store = createStore({
  email: '',
  password: '',
}).use(
  validate({
    schema: (state) => {
      const errors = [];
      if (!state.email.includes('@')) {
        errors.push({ path: ['email'], message: 'Invalid email' });
      }
      if (state.password.length < 8) {
        errors.push({ path: ['password'], message: 'Too short' });
      }
      return errors;
    },
  })
);

const form = store as typeof store & ValidationAPI;

store.setState({ email: 'ada@example.com' }); // validated after the change
console.log(form.isValid());                    // false
console.log(form.getErrors()[0]?.message);      // 'Too short'`;

const zodUsageCode = `import { createStore, validate, type ValidationAPI } from '@oxog/state';
import { z } from 'zod';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  age: z.number().min(18, 'Must be 18 or older'),
});

const store = createStore({
  email: 'ada@example.com',
  password: 'correct horse',
  age: 0,
}).use(
  validate({
    schema,
    on: 'manual', // only validate when validate() is called
  })
);

const form = store as typeof store & ValidationAPI;
console.log(form.validate().errors[0]?.message); // 'Must be 18 or older'`;

const helpersCode = `import {
  createStore,
  validate,
  createValidator,
  createFieldValidator,
  combineValidators,
} from '@oxog/state';

interface Account {
  name: string;
  age: number;
}

const rules = combineValidators<Account>(
  createValidator((s) => s.name.length > 0, 'Name required'),
  createFieldValidator('age', (age: number) => age >= 18, 'Must be 18+')
);

console.log(rules({ name: '', age: 20 }).errors);
// [{ path: [], message: 'Name required' }]

const store = createStore<Account>({ name: '', age: 0 }).use(validate({ schema: rules }));`;

const reactUsageCode = `import { useStore } from '@oxog/state';
import { form } from './form';

function Form() {
  // Re-render on every change; validation (on: 'change') has run before the render
  const email = useStore(form, (s) => s.email);
  const errors = form.getErrors();

  return (
    <div>
      <input value={email} onChange={(e) => form.setState({ email: e.target.value })} />
      {errors.map((error) => (
        <p key={error.path.join('.')}>{error.message}</p>
      ))}
    </div>
  );
}`;

export function ValidateApi() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <h1 className="text-4xl font-bold font-mono">validate</h1>
          <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full">
            New in v1.2
          </span>
        </div>
        <p className="text-xl text-muted-foreground mb-8">
          Schema-agnostic validation plugin supporting Zod, Yup, or custom validators
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">Signature</h2>
          <CodeBlock code={signatureCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4">Description</h2>
          <p className="text-muted-foreground mb-4">
            The <code>validate</code> plugin checks the state against a Zod-like schema, a Yup-like
            schema or a validator function, records the errors and adds <code>validate</code>,{' '}
            <code>isValid</code>, <code>getErrors</code> and <code>clearErrors</code> to the store.
            Validation runs after the state has changed: it reports errors but never rejects an update.
          </p>

          <h2 className="text-2xl font-semibold mb-4">Options</h2>
          <table className="w-full text-left border-collapse mb-8">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-4">Option</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>schema</code></td>
                <td className="py-2 pr-4"><code>Schema | function</code></td>
                <td className="py-2">Zod/Yup schema or validator function (required)</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>on</code></td>
                <td className="py-2 pr-4"><code>string</code></td>
                <td className="py-2">'change' (default) | 'manual' | 'commit' (same as 'manual')</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>onError</code></td>
                <td className="py-2 pr-4"><code>function</code></td>
                <td className="py-2">Callback when validation fails</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>throwOnError</code></td>
                <td className="py-2 pr-4"><code>boolean</code></td>
                <td className="py-2">Make <code>validate()</code> throw on failure</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>paths</code></td>
                <td className="py-2 pr-4"><code>Array&lt;keyof State&gt;</code></td>
                <td className="py-2">Validate only these keys</td>
              </tr>
            </tbody>
          </table>

          <h2 className="text-2xl font-semibold mb-4">Custom Validator</h2>
          <CodeBlock code={basicUsageCode} language="typescript" filename="custom.ts" />

          <h2 className="text-2xl font-semibold mb-4">Zod Schema</h2>
          <p className="text-muted-foreground mb-4">
            Pass a Zod schema directly. Its issues become <code>{'{ path, message, rule }'}</code> errors:
          </p>
          <CodeBlock code={zodUsageCode} language="typescript" filename="zod.ts" />

          <h2 className="text-2xl font-semibold mb-4">Validator Helpers</h2>
          <p className="text-muted-foreground mb-4">
            <code>createValidator</code>, <code>createFieldValidator</code>,{' '}
            <code>combineValidators</code> and <code>createAsyncValidator</code> build validator functions:
          </p>
          <CodeBlock code={helpersCode} language="typescript" filename="helpers.ts" />

          <h2 className="text-2xl font-semibold mb-4">React Integration</h2>
          <p className="text-muted-foreground mb-4">
            There is no validation hook. Read the errors while rendering with <code>useStore</code>:
          </p>
          <CodeBlock code={reactUsageCode} language="typescript" filename="Form.tsx" />

          <div className="mt-8 p-4 bg-muted rounded-lg">
            <h4 className="font-semibold mb-2">Supported Schema Libraries</h4>
            <ul className="list-disc list-inside text-muted-foreground">
              <li><strong>Zod</strong> - any object with <code>safeParse</code>; issues become errors</li>
              <li><strong>Yup</strong> - any object with <code>validateSync</code></li>
              <li><strong>Custom</strong> - a function returning a boolean, an array of errors or {'{ valid, errors }'}</li>
            </ul>
          </div>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/api/effects"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            effects
          </Link>
          <div />
        </div>
      </div>
    </div>
  );
}
