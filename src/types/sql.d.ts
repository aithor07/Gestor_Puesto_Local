// Declaración de tipos para archivos .sql importados con babel-plugin-inline-import
declare module '*.sql' {
  const content: string;
  export default content;
}
