# Documentation website

<p align="center">
  <a href="https://codecov.io/gh/bhouston/yargs-file-commands"><img src="https://codecov.io/gh/bhouston/yargs-file-commands/branch/main/graph/badge.svg" alt="coverage"></a>
  <a href="https://github.com/bhouston/yargs-file-commands/actions/workflows/verify.yml"><img src="https://raw.githubusercontent.com/bhouston/yargs-file-commands/verifyscript-badges/verified.svg" title="Repository verification coverage" alt="VerifyScript verified coverage in selected modules"></a>
</p>

From the repository root:

```sh
pnpm docs:dev
pnpm docs:build
```

The build regenerates `docs/api/` from the library's public TypeScript entry point and JSDoc using TypeDoc and typedoc-plugin-markdown. Edit API comments in the library source, not generated Markdown. Generated files and Docusaurus outputs are ignored.

Hand-written guides live in `docs/`. Markdown is parsed as standard Markdown so generated TypeScript signatures do not need MDX escaping. Broken links fail production builds.

The Release workflow deploys the site, from the release tag, to https://yargs-file-commands.ben3d.ca using an uploaded GitHub Pages artifact. The repository must have Pages enabled with **GitHub Actions** as its build source. `static/CNAME` and the Pages custom domain must both name the host.
