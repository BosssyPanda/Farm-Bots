/**
 * Registers the kit's Java colouring and theme with a loaded Monaco, once per Monaco instance.
 */
import { KIT_JAVA_LANGUAGE_ID, kitJavaConfiguration, kitTokensProvider } from "./kitJava";
import { KIT_SQL_LANGUAGE_ID, kitSqlConfiguration, kitSqlTokensProvider } from "./kitSql";
import { KIT_THEME_NAME, kitThemeData } from "./kitTheme";
import type { Monaco } from "./monacoLoad";

const registered = new WeakSet<Monaco>();

export function registerKitMonaco(monaco: Monaco): void {
  if (registered.has(monaco)) return;
  monaco.languages.register({ id: KIT_JAVA_LANGUAGE_ID });
  monaco.languages.setLanguageConfiguration(KIT_JAVA_LANGUAGE_ID, kitJavaConfiguration);
  monaco.languages.setTokensProvider(KIT_JAVA_LANGUAGE_ID, kitTokensProvider);
  monaco.languages.register({ id: KIT_SQL_LANGUAGE_ID });
  monaco.languages.setLanguageConfiguration(KIT_SQL_LANGUAGE_ID, kitSqlConfiguration);
  monaco.languages.setTokensProvider(KIT_SQL_LANGUAGE_ID, kitSqlTokensProvider);
  monaco.editor.defineTheme(KIT_THEME_NAME, kitThemeData);
  registered.add(monaco);
}
