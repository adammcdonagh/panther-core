const calls = [];

module.exports = {
  calls,
  configure({ configFile, packageName }) {
    return {
      applyServer(context, callback) {
        calls.push({ configFile, packageName, alerts: context.alerts });
        if (configFile === 'throw') throw new Error('plugin threw');
        if (configFile === 'fail') return callback(new Error('plugin failure'));
        callback(null);
      },
    };
  },
};
