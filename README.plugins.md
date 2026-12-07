# Panther Plugin Extensions

Plugins are npm packages loaded explicitly by the console or server. They run
with the permissions of the service, so only install plugins you trust.

## Configuration

List a package in each service that should load it. An optional `config` value
is passed to the plugin; the plugin decides how to interpret it.

Console `config.yml`:

```yaml
plugins:
  - package: panther-example-plugin
    config: /etc/panther/example.yml
```

Server `server.ini`:

```ini
plugins = [{"package":"panther-example-plugin","config":"/etc/panther/example.yml"}]
```

## Plugin contract

Export a plugin object directly or export `configure({ configFile, packageName })`
that returns one:

```js
module.exports.configure = ({ configFile, packageName }) => ({
  name: packageName,
  applyConsole(context) {
    // Register console extensions.
  },
  applyServer(context, callback) {
    // Register server extensions, then report completion.
    callback(null);
  },
});
```

Hooks are optional. `applyConsole` runs before Express is created and receives
`Field`, `SocketIO`, `config`, `logger`, and `registerAdminSection(section)`.
An admin section can contain `id`, `title`, `help`, `containerId`, `html`, or
`template` and `locals`. Templates are rendered with the console config.

`applyServer` runs after alert definitions are loaded and before the alert
schema is registered. It receives `alerts`, `mongoose`, `nconf`, and `logger`,
and must call its callback with any error. Database migrations should use the
existing `migrate-mongo` mechanism; plugin-specific schema extensions and SSO
are not part of this framework.

## Install at build time

Add a pinned, installable plugin package to the dependencies of each service
that loads it and commit the resulting manifest and root `package-lock.json`
in your deployment's source tree. For example:

```sh
npm install --workspace=oa-event-console --save-exact panther-example-plugin@1.2.3
npm install --workspace=oa-event-server --save-exact panther-example-plugin@1.2.3
npm ci
npm run build
```

To include a Git plugin in Docker images, run the following from the Panther
repository root. Replace the URL and `<commit-sha>` with the plugin repository
and its full commit SHA:

```sh
npm install --workspace=oa-event-console --save-exact 'git+https://github.com/example/panther-example-plugin.git#<commit-sha>'
npm install --workspace=oa-event-server --save-exact 'git+https://github.com/example/panther-example-plugin.git#<commit-sha>'
git diff -- packages/oa-event-console/package.json packages/oa-event-server/package.json package-lock.json
npm run build:docker
```

Only add the dependency to the service workspaces that use it. Commit the
changed service manifests and root lockfile in your deployment's source tree.
The existing Dockerfiles use those files: the builder installs the locked
dependencies, and the console and server images copy the installed packages.
There is no need to add the repository URL to a Dockerfile. The build produces
local `event-console` and `event-server` images; it does not modify pre-built
Docker Hub images.

Configure each service to load the plugin by its npm package name, as shown
above, and make any plugin configuration files available to the container.
Rebuild the images when plugin dependencies change. Containers do not download
or install plugins at startup.

Git dependencies are useful during development. For production, prefer a
reviewed, versioned package or tarball from a trusted source, and include it
in the image at build time. Only install plugins and dependencies you trust:
installing packages can execute their scripts, and loaded plugins run with the
service's permissions. Pinning a commit does not establish that it is safe.

The Docker builder runs `npm ci --ignore-scripts`, so do not rely on install
scripts to compile the plugin inside the image. Its installed package must
already contain any compiled files it needs. The build needs access to the
Git repository; do not put credentials in the repository URL or Dockerfile.
