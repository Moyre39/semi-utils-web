import js from '@eslint/js'
import ts from 'typescript-eslint'
import vue from 'eslint-plugin-vue'
export default [
  {ignores:['dist/**','node_modules/**','test-results/**','playwright-report/**']},
  ...ts.configs.recommended, ...vue.configs['flat/essential'],
  {files:['**/*.vue'],languageOptions:{parserOptions:{parser:ts.parser}}},
  {files:['src/**/*.{ts,vue}','tests/**/*.ts'],rules:{...js.configs.recommended.rules,'no-undef':'off','no-unused-vars':'off','no-control-regex':'off'}}
]
