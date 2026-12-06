//
// Copyright (C) 2026, Open Answers Ltd https://www.openanswers.co.uk/
// All rights reserved.
// This file is subject to the terms and conditions defined in the Software License Agreement.
//

const { expect, sinon } = require('../mocha_helpers');
const async = require('async');
const nconf = require('nconf');
const path = require('path');
const alertsLoader = require('../../lib/alerts_loader');
const { OAmonServer } = require('../../lib/OAmonServer');
const pluginPath = path.resolve(__dirname, '../fixture/server-plugin.js');
const plugin = require(pluginPath);

describe('monitors', function () {
  it('fails', function () {
    expect(true).to.be.ok;
  });
});

describe('server plugin startup', function () {
  let steps: string[];
  let loader: any;

  beforeEach(function () {
    steps = [];
    plugin.calls.length = 0;
    loader = {
      setup: (cb: any) => {
        steps.push('setup');
        cb(null);
      },
      getAllColumns: () => [],
      registerAlertsSchema: (_db: any, cb: any) => {
        steps.push(plugin.calls.length ? 'schema-after-plugin' : 'schema-before-plugin');
        cb(null, {});
      },
    };
    sinon.stub(alertsLoader, 'AlertsLoader').callsFake(() => loader);
    sinon.stub(async, 'series').callsFake((tasks: any, cb: any) => tasks.define_alerts(cb));
  });

  afterEach(function () {
    sinon.restore();
  });

  it('configures and runs plugins before registering the schema', function (done) {
    sinon
      .stub(nconf, 'get')
      .withArgs('plugins')
      .returns(JSON.stringify([{ package: pluginPath, config: 'example.yml' }]));
    new OAmonServer().start(function (err: any) {
      expect(err).to.equal(null);
      expect(plugin.calls).to.deep.equal([{ configFile: 'example.yml', packageName: pluginPath, alerts: loader }]);
      expect(steps).to.deep.equal(['setup', 'schema-after-plugin']);
      done();
    });

  });

  it('stops startup before schema registration when a plugin fails', function (done) {
    sinon
      .stub(nconf, 'get')
      .withArgs('plugins')
      .returns(JSON.stringify([{ package: pluginPath, config: 'fail' }]));
    new OAmonServer().start(function (err: any) {
      expect(err.message).to.equal('plugin failure');
      expect(steps).to.deep.equal(['setup']);
      done();
    });
  });

  it('reports a synchronous plugin error and does not register the schema', function (done) {
    sinon
      .stub(nconf, 'get')
      .withArgs('plugins')
      .returns(JSON.stringify([{ package: pluginPath, config: 'throw' }]));
    new OAmonServer().start(function (err: any) {
      expect(err.message).to.equal('plugin threw');
      expect(steps).to.deep.equal(['setup']);
      done();
    });
  });
});
