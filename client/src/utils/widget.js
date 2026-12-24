import { registerPlugin } from '@capacitor/core';

// Implemented in the apps: WidgetPlugin.swift and WidgetPlugin.java.
const LifeWidget = registerPlugin('LifeWidget');

export const updateWidget = (data) => LifeWidget.update({ data: JSON.stringify(data) });
