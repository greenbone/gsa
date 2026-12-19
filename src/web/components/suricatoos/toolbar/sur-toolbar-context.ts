/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {createContext} from 'react';

/**
 * True around the icons of the toolbar of a list (EntitiesPage), and false again
 * inside a dialog (Dialog.tsx). Inside it, the New with a click and a title is a
 * button with its title as text, and the New of the tasks, which opens a menu,
 * too (§6.2 of the design).
 */
const SurToolbarContext = createContext<boolean>(false);

export default SurToolbarContext;
