# Suggesting nodes for an image

The curator has the final say on every node. Give your suggestion, the runner-up, and the facts behind them, so that the curator can choose quickly.

An image has one **specific** node, the taxon that it shows, and may have one **general** node, an ancestor of the specific node. The image illustrates every node from the specific node up to the general node.

## Specific node

Use the narrowest taxon that the image and the contributor's identification support. Do not make it narrower than they claimed.

1. **Is it already in the source data?** `search_nodes` with the name, its synonyms, older combinations, and spelling variants.
2. **Is it linked under another name?** `search_external_taxa` searches GBIF, NCBI, the Open Tree of Life, and the Paleobiology Database. Each result has the `node` it is linked to, if any.
    - Search with every name you know of. A name may be missing from a database that has its synonym.
    - Databases in `unavailable` were not searched. That is not the same as having no match. Try again later, or say so.
    - Compare `group` before trusting a match. Animals, plants, and bacteria may share a genus name: _Aotus_ is both a monkey and a legume.
    - `accepted` means that the database prefers another name. Import the accepted taxon, not the synonym. If databases disagree, read the `taxonomy` guide.
    - `fuzzy` results are guesses about spelling.
3. **If there is no node,** choose where it comes from:
    - `get_external_lineage` for each database that has it. Prefer the one whose hierarchy best fits the existing tree and current literature. GBIF is broad but mostly ranks from kingdom to species. NCBI has many clades, but only for organisms with molecular data, so it lacks most extinct ones. Open Tree of Life has more clades. The Paleobiology Database is usually best for extinct animals.
    - Note which ancestors have a `node`. Importing from GBIF or NCBI places the new node under the closest one that does, skipping the rest. Importing from the others creates all the ones that are missing, so look for any that exist under another name first.
    - If no database has it, propose a new node with a name and a parent, citing the publication that named it.
4. **Link equivalents.** Propose links for every database that has the same taxon, not only the one that was imported.

### Names

The first name is canonical. The others are synonyms and common names.

- Add common names that are in established use, as listed in `commonNames` or in reliable sources. Capitalize only proper names: `African pygmy mouse`. Use the plural for a group: `pygmy marmosets`. Names in any language are welcome.
- Do not add translations, descriptions, or names that you made up.
- Give authorship if known, without a comma before the year: `Hyaenidae Gray 1821`, `Amphimachairodus palanderi (Zdansky 1924)`.

### Is the hierarchy up to date?

Compare the node's lineage from `get_node` with the external lineages and with recent phylogenetic studies. If its placement is outdated, report it as a separate taxonomic revision. It need not hold up the image, unless it changes the choice of general node.

## General node

The general node says how widely the image can stand for a group. `get_node_illustration` gives the facts for choosing it.

**Previously illustrated specific node:** look at `generalNodes`, the ones used by its existing images, most used first. Follow them unless the new image differs in how typical it is.

**Previously unillustrated specific node:** start at `closestIllustratedAncestor`, the smallest supertaxon that already had images. Then adjust.

- **Go broader** if the animal, plant, or other organism looks typical of a larger group, so that someone could use the image for any member of it. This is common.
- **Go narrower** if it has distinctive features that most of that group lacks. An image of a bizarre species should not stand for its whole family.
- **Use none** if the image has a NonCommercial license, however typical it looks. New submissions cannot have one, but older images may.
- **Use none** if it shows a highly derived form that is easily distinguished from its immediate ancestors, such as most breeds of dog.

In a comparison with 60 recent images, 51 had a general node. The closest illustrated supertaxon was the choice made for 20 of those, and within one step of it for 39. When they differed, the choice was broader 22 times and narrower 9 times. So treat it as a starting point, and always give a runner-up for the curator to consider.

Silhouettes are judged by outline. Relatives that differ only in color are alike here.

The general node must be an ancestor of the specific node. Changing the specific node clears the general node.
