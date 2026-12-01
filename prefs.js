/* prefs.js
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';

import { ExtensionPreferences, gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class HeadphoneSwitchPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        const page = new Adw.PreferencesPage();
        const group = new Adw.PreferencesGroup({
            title: _('Startup'),
            description: _('Startup settings override the last device selected from the panel menu. With both disabled, the last selected device is reapplied.'),
        });

        const internalRow = new Adw.SwitchRow({
            title: _('Internal Speakers'),
        });
        const headphoneRow = new Adw.SwitchRow({
            title: _('Headphone'),
        });

        settings.bind('default-internal', internalRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        settings.bind('default-headphone', headphoneRow, 'active', Gio.SettingsBindFlags.DEFAULT);

        group.add(internalRow);
        group.add(headphoneRow);
        page.add(group);
        window.add(page);
    }
}
