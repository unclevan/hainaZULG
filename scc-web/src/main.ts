import { createApp } from "vue";
import { createPinia } from "pinia";
import "./shared/styles.css";
import App from "./App.vue";
import router from "./router";
import { useAppearanceStore } from "./shared/appearance";
import { portal } from "./shared/portal";

const favicon = document.createElement("link");
favicon.rel = "icon";
favicon.href = `${import.meta.env.BASE_URL}favicon-${portal}.ico`;
document.head.appendChild(favicon);

const pinia = createPinia();
useAppearanceStore(pinia);
createApp(App).use(pinia).use(router).mount("#app");
