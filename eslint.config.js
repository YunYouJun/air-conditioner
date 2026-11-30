import antfu from '@antfu/eslint-config'

export default antfu({
  ignores: [
    'apps/macos/.build',
    'apps/macos/build',
    'apps/weapp/dist',
    'apps/weapp/.weapp-vite',
  ],
  rules: {
    'antfu/reasonable-newline': 'off',
    'no-use-before-define': 'off',
    'react/react-in-jsx-scope': 'off',
    'react/display-name': 'off',
  },
})
