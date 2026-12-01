import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { CodeBlock } from '@/components/code/CodeBlock';
import { InstallTabs } from '@/components/common/InstallTabs';

const peerDepsCode = `# npm
npm install react

# yarn
yarn add react

# pnpm
pnpm add react

# bun
bun add react`;

const importCode = `// ES Modules
import { createStore, useStore } from '@oxog/state';

// CommonJS
// const { createStore, useStore } = require('@oxog/state');

// Without React (Node.js, Vue, Svelte, plain DOM): same API, no hooks
// import { createStore } from '@oxog/state/vanilla';

// Browser (CDN build, global OxogState):
// <script src="https://unpkg.com/@oxog/state@1.3.1/dist/iife/index.global.js"></script>
// const { createStore } = window.OxogState;`;

export function Installation() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold mb-4">Installation</h1>
        <p className="text-xl text-muted-foreground mb-8">
          Get started with @oxog/state in your project
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">Package Manager</h2>
          <p className="mb-4 text-muted-foreground">
            Install @oxog/state using your preferred package manager:
          </p>
          <div className="mb-8">
            <InstallTabs />
          </div>

          <h2 className="text-2xl font-semibold mb-4">Peer Dependencies</h2>
          <p className="mb-4 text-muted-foreground">
            The React hooks need React 18 or newer (<code>react</code> is an optional peer dependency).
            The main entry <code>@oxog/state</code> exports the hooks and therefore imports{' '}
            <code>react</code>. Without React, import from <code>@oxog/state/vanilla</code> (since
            v1.3.1): the same API without the hooks, and it never imports <code>react</code>. The CDN
            build works without React; load React's UMD build first to use the hooks there.
          </p>
          <CodeBlock code={peerDepsCode} language="bash" filename="terminal" />

          <h2 className="text-2xl font-semibold mb-4">Importing</h2>
          <p className="mb-4 text-muted-foreground">
            You can import the functions you need from the package:
          </p>
          <CodeBlock code={importCode} language="typescript" filename="index.ts" />

          <h2 className="text-2xl font-semibold mb-4">TypeScript Support</h2>
          <p className="mb-4 text-muted-foreground">
            @oxog/state is written in TypeScript and includes type definitions out of
            the box. No additional @types packages are needed.
          </p>

          <h2 className="text-2xl font-semibold mb-4">Next Steps</h2>
          <p className="text-muted-foreground mb-4">
            After installation, check out the Quick Start guide to create your first store.
          </p>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/docs/introduction"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            Introduction
          </Link>
          <Link
            to="/docs/quick-start"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            Quick Start
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
