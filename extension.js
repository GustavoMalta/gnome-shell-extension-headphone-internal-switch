/* extension.js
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

import GObject from 'gi://GObject';
import St from 'gi://St';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import { Extension, gettext as _ } from 'resource:///org/gnome/shell/extensions/extension.js';

const DEFAULT_ITEM = {
    item: null,
    icon: null,
};

const items = {
    internal: DEFAULT_ITEM,
    headphone: DEFAULT_ITEM
}

let lastStatus = null;
let lastSpeakerStatus = null;
let lastHeadphoneStatus = null;
let signalsIds = []

async function setSelected(selected, that, active = null) {
    if (selected == "internal") {
        if (active != null) {
            items.internal.item.setOrnament(active ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
            lastSpeakerStatus = active;
        } else {
            const isCurrentlyChecked = items.internal.item._ornament == PopupMenu.Ornament.CHECK;
            const newStatus = !isCurrentlyChecked;
            items.internal.item.setOrnament(newStatus ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
            lastSpeakerStatus = newStatus;
        }
    } else {
        if (active != null) {
            items.headphone.item.setOrnament(active ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
            lastHeadphoneStatus = active;
        } else {
            const isCurrentlyChecked = items.headphone.item._ornament == PopupMenu.Ornament.CHECK;
            const newStatus = !isCurrentlyChecked;
            items.headphone.item.setOrnament(newStatus ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
            lastHeadphoneStatus = newStatus;
        }
    }

    try {
        if (items.internal.item._ornament == PopupMenu.Ornament.CHECK) {
            if (items.headphone.icon.get_parent() == that) {
                that.remove_child(items.headphone.icon);
                that.add_child(items.internal.icon);
            }
        }
        else {
            if (items.internal.icon.get_parent() == that)
                that.remove_child(items.internal.icon);
            if (items.headphone.icon.get_parent() != that)
                that.add_child(items.headphone.icon);
        }
    } catch (e) {
        logError(e, "Fail switch topBar icon:")
    }
}


async function hasHeadphoneActive() {
    try {

        const [ok, out] = await execCommand(['amixer', '-c0', 'get', 'Headphone'])

        if (ok && out.length > 0) {
            return out[0].includes('[on]')
        }

        throw Error('Unexpected error');

    } catch (e) {
        logError(e, 'Fail to execute amixer');
        return false;
    }
}

async function execCommand(argv) {
    let cancelId = 0;

    const proc = new Gio.Subprocess({
        argv,
        flags: Gio.SubprocessFlags.STDOUT_PIPE |
            Gio.SubprocessFlags.STDERR_PIPE,
    });

    const cancellable = new Gio.Cancellable();
    cancelId = cancellable.connect(() => proc.force_exit());

    try {

        proc.init(cancellable);

        const [success, response] =
            await new Promise((resolve, reject) => {
                proc.communicate_utf8_async(null, cancellable, (proc, res) => {
                    try {
                        if (!proc.get_if_exited())
                            throw new Error("Subprocess failed to exit in time!");

                        resolve([proc.get_if_exited(), proc.communicate_utf8_finish(res).slice(1)])

                    } catch (e) {
                        reject(e);
                    }
                });
            });

        if (!success) {
            const status = proc.get_exit_status();

            throw new Gio.IOErrorEnum({
                code: Gio.IOErrorEnum.FAILED,
                message: `Command '${argv}' failed with exit code ${status}`,
            });
        }
        return [success, response]
    } finally {
        if (cancelId > 0)
            cancellable.disconnect(cancelId);
    }
}

const Indicator = GObject.registerClass(
    class Indicator extends PanelMenu.Button {
        _init() {
            super._init(0.0, _('Headphone Switch Indicator'));

            items.internal = {
                item: new PopupMenu.PopupMenuItem(_('Internal Speakers')),
                icon: new St.Icon({
                    icon_name: 'audio-speakers-symbolic',
                    style_class: 'system-status-icon',
                })
            }
            items.headphone = {
                item: new PopupMenu.PopupMenuItem(_('Headphone')),
                icon: new St.Icon({
                    icon_name: 'audio-headphones-symbolic',
                    style_class: 'system-status-icon',
                })
            }

            this.add_child(items.headphone.icon);

            const signalA = items.internal.item.connect('activate', async () => {
                try {
                    if (items.internal.item._ornament == PopupMenu.Ornament.CHECK && items.headphone.item._ornament == PopupMenu.Ornament.NONE)
                        items.headphone.item.activate(null);

                    let cmd = ['amixer', '-c', '0', 'set', 'Speaker', 'on', '100']
                    if (items.internal.item._ornament == PopupMenu.Ornament.CHECK)
                        cmd = ['amixer', '-c', '0', 'set', 'Speaker', 'off', '0'];

                    const [success] = await execCommand(cmd);
                    if (success) {
                        await setSelected('internal', this)
                    } else {
                        throw Error('Fail on active internal')
                    }
                } catch (error) {
                    logError(error, "Fail on execute amixer activating speakers")
                    Main.notify(_('Error activating internal speakers'));
                }
            });

            const signalB = items.headphone.item.connect('activate', async () => {
                try {
                    if (items.headphone.item._ornament == PopupMenu.Ornament.CHECK && items.internal.item._ornament == PopupMenu.Ornament.NONE)
                        items.internal.item.activate(null);

                    let cmd = ['amixer', '-c', '0', 'set', 'Headphone', '100']
                    if (items.headphone.item._ornament == PopupMenu.Ornament.CHECK)
                        cmd = ['amixer', '-c', '0', 'set', 'Headphone', '0'];

                    const [success] = await execCommand(cmd);
                    if (success) {
                        await setSelected('headphone', this)
                    } else {
                        throw Error('Fail on active headphone')
                    }
                } catch (error) {
                    logError(error, "Fail on execute amixer activating headphone")
                    Main.notify(_('Error activating headphone'));
                }
            });

            signalsIds.push(signalA)
            signalsIds.push(signalB)

            this.menu.addMenuItem(items.internal.item);
            this.menu.addMenuItem(items.headphone.item);
        }

        setIcon(iconName) {
            this._icon.icon_name = iconName;
        }
    });

export default class HeadphoneSwitchExtension extends Extension {
    enable() {
        this._indicator = new Indicator();
        Main.panel.addToStatusArea(this.uuid, this._indicator);

        const checkStatus = async () => {
            try {
                const currentStatus = await hasHeadphoneActive();
                if (this._indicator != null) {

                    const [okSpeaker, outSpeaker] = await execCommand(['amixer', '-c0', 'get', 'Speaker'])
                    if (okSpeaker && outSpeaker.length > 0) {
                        const currentSpeakerStatus = outSpeaker[0].includes('[on]')
                        if (currentSpeakerStatus != lastSpeakerStatus) {
                            await setSelected('internal', this._indicator, currentSpeakerStatus)
                        }
                    }

                    const [okHead, outHead] = await execCommand(['amixer', '-c0', 'get', 'Headphone'])
                    if (okHead && outHead.length > 0) {
                        const currentHeadphoneStatus = !outHead[0].includes('[0%]')

                        if (currentHeadphoneStatus != lastHeadphoneStatus) {
                            await setSelected("headphone", this._indicator, currentHeadphoneStatus)
                        }
                    }

                }

                if (currentStatus != lastStatus) {
                    lastStatus = currentStatus;
                    if (currentStatus) {
                        if (this._indicator == null) {
                            this._indicator = new Indicator();
                            Main.panel.addToStatusArea(this._uuid, this._indicator);
                            await setSelected("headphone", this._indicator, true)
                        }
                    } else {
                        if (this._indicator != null) {
                            this._indicator.destroy();
                            this._indicator = null;
                        }
                    }
                }

            } catch (error) {
                logError(error, "Fail to check headphone status");
            }
        };

        checkStatus();
        this._sourceId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 2, () => {
            checkStatus();
            return GLib.SOURCE_CONTINUE;
        });
    }

    disable() {
        if (signalsIds.length) {
            signalsIds.map(signalId =>
                global.settings.disconnect(signalId)
            )
            signalsIds = []
        }

        if (this._sourceId) {
            GLib.Source.remove(this._sourceId);
            this._sourceId = null;
        }
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
        lastStatus = null;
        lastSpeakerStatus = null;
        lastHeadphoneStatus = null;
    }
}