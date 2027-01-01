# Suggesting nodes for an image

The curator has the final say on every node. Give your suggestion, the runner-up, and the facts behind them, so that the curator can choose quickly.

An image has one **specific** node, the taxon that it shows, and may have one **general** node, an ancestor of the specific node. The image illustrates every node from the specific node up to the general node.

## Specific node

**Use the taxon that the contributor identified.** In a submission, it takes one of these forms:

- **An existing node or an external taxon** (almost always). `identifier` refers to it, and `newTaxonName` is null. If an external taxon is not linked to a node yet, it needs to be imported or linked.
- **A new name and a parent** (rare). `newTaxonName` is the name, and `identifier` refers to the _parent_, not to the taxon shown. This is for taxa that are in neither the source data nor the external databases, such as species that were just published. The specific node will be a new one, under that parent.

Suggest a different specific node only if the identification is too general, as described next, or if the image appears to show something else. In either case, give your evidence.

### Is the identification too general?

Contributors sometimes name a much larger taxon than the one that they drew, such as "Platyhelminthes" for a silhouette of a _Dugesia_. Point this out if the image shows enough detail to belong to a narrower taxon. A broad identification is not wrong in itself: the image may be meant to show an ancestral or generalized form, or the organism may not be identifiable any further.

There are two ways to resolve it. Offer the curator both:

1. **Ask the contributor** whether they can be more specific. They may know the species, or have the photograph or specimen that they worked from. Draft an email for the curator to edit and send.
2. **Attempt an identification.** Use the outline, the attribution, any source it names, and the contributor's other work. Go only as narrow as the evidence allows, which may be a genus or family and not a species. Give the diagnostic features, your sources, your confidence, and the alternatives that you could not rule out. Present it as your identification, not the contributor's.

### Finding the node

Use these steps to find the node for an external taxon, to check that a new name really is new, or to find the node for a narrower identification.

1. **Is it already in the source data?** `search_nodes` with the name, its synonyms, older combinations, and spelling variants.
2. **Is it linked under another name?** `search_external_taxa` searches GBIF, NCBI, the Open Tree of Life, and the Paleobiology Database. Each result has the `node` it is linked to, if any.
    - Search with every name you know of. A name may be missing from a database that has its synonym.
    - Databases in `unavailable` were not searched. That is not the same as having no match. Try again later, or say so.
    - Compare `group` before trusting a match. Animals, plants, and bacteria may share a genus name: _Aotus_ is both a monkey and a legume.
    - `accepted` means that the database prefers another name. If databases disagree, read the `taxonomy` guide. Import the accepted taxon, not the synonym, unless the name is a subspecies (trinomial) and the accepted name is its species (binomial). Some databases treat those as synonyms, but PhyloPic does so only if the species has no other subspecies (see _Ranked taxa with the same content_ in the `taxonomy` guide). If it has others:
        - The subspecies has its own node, as a child of the species. The API refuses to import anything that the database calls a synonym, so propose creating the node directly.
        - Propose linking the subspecies' `identifier` to it only if that differs from the one in `accepted`. If they are the same, the identifier is for the species.
        - Importing from the Open Tree of Life adds the synonyms that it lists, but leaves trinomials out of the names of a species. Nodes imported in the past may still have them. If you find any, propose removing them.
    - `fuzzy` results are guesses about spelling.
3. **If there is no node,** choose where it comes from:
    - `get_external_lineage` for each database that has it. Prefer the one whose hierarchy best fits the existing tree and current literature. GBIF is broad but mostly ranks from kingdom to species. NCBI has many clades, but only for organisms with molecular data, so it lacks most extinct ones. Open Tree of Life has more clades. The Paleobiology Database is usually best for extinct animals.
    - Note which ancestors have a `node`. Importing from GBIF or NCBI places the new node under the closest one that does, skipping the rest. Importing from the others creates all the ones that are missing, so look for any that exist under another name first.
    - If no database has it, propose a new node with a name and a parent, citing the publication that named it.
4. **Link equivalents.** Whenever a node is created or imported, look for the same taxon in _all_ the external databases, not only the one that it came from. Propose links for its synonyms too.
    - `search_external_taxa` covers GBIF, NCBI, the Open Tree of Life, and the Paleobiology Database. Search for each synonym as well, since the databases often prefer different names.
    - Nodes are also linked to the [Encyclopedia of Life](https://eol.org) (`eol.org/pages`) and [IRMNG](https://www.irmng.org) (`irmng.org/taxname`), which it does not cover. The Encyclopedia of Life often has several pages for one taxon: use the one with the lowest number.
    - Wikipedia lists synonyms and common names. Check any that it calls doubtful.

### Names

The first name is canonical. The others are synonyms and common names.

- Add common names that are in established use, as listed in `commonNames` or in reliable sources. Wikipedia is an excellent one: common names are usually in bold in the opening section of an article. Capitalize only proper names: `African pygmy mouse`. Use the plural for a group: `pygmy marmosets`. Names in any language are welcome.
- Do not add translations, descriptions, or names that you made up.
- Give authorship if known, without a comma before the year: `Hyaenidae Gray 1821`, `Amphimachairodus palanderi (Zdansky 1924)`.

### Is the hierarchy up to date?

Compare the node's lineage from `get_node` with the external lineages and with recent phylogenetic studies. If its placement is outdated, report it as a separate taxonomic revision. It need not hold up the image, unless it changes the choice of general node.

## General node

**An image with a NonCommercial license must not have a general node**, however closely it resembles an ancestor. Check the license first. New submissions cannot have a NonCommercial license, but older images may. If one of them has a general node, recommend removing it.

For all other images, follow the rest of this section.

The general node is the most inclusive taxon whose **ancestral form** the image closely resembles. For example, the general node should be _Mammalia_ if and only if the image closely resembles what we think the ancestral mammal looked like.

Never ask whether the organism is a "typical", "average", or "representative" member of a group. Taxa do not have types in that sense. How common, familiar, or numerous a form is among a group's members says nothing about its ancestor.

To choose, go up the lineage from the specific node. At each step, ask whether the image still closely resembles the inferred ancestor of that taxon. Stop before the first one where it does not.

- Look for features visible in the outline that evolved within the taxon. If the image shows them, that taxon is too broad. If it lacks features that the ancestor is thought to have had, that taxon is also too broad.
- Base the ancestor's appearance on evidence: early fossil members, close outgroups, and published ancestral state reconstructions. Cite what you used. A living species is not an ancestor, but it may have kept a similar form.
- **Always consult sources outside PhyloPic.** Its data shows which taxa have images, not which forms are derived. Look up the specific node and the taxa above it, starting with Wikipedia, and look for anything that sets the organism apart from its relatives, such as unusual size, habitat, or way of life. For example, _Alicella gigantea_ has the outline of an amphipod, but it is a derived "supergiant", so it should have no general node.
- **Form can differ from classification.** An image may resemble the ancestor of a broader taxon than its classification suggests, such as an early pinnipediform drawn with long walking limbs, much like _Enaliarctos_. Make that case if the outline supports it, and say what it rests on. Posture alone is weak evidence, since it is the artist's choice. This is not an exact science, and the curator may or may not agree.
- This takes judgment. Give the curator two or three candidates, including "none" if it is plausible, with the evidence for and against each. Say which you favor.
- If the ancestor's appearance is unknown or disputed, say so, and suggest the broadest taxon for which there is good evidence.

`get_node_illustration` gives the facts about existing images.

**Previously illustrated specific node:** look at `generalNodes`, the ones used by its existing images, most used first. Follow them unless the new image resembles the ancestral form more or less closely than those images do, or the evidence contradicts them.

**Previously unillustrated specific node:** start at `closestIllustratedAncestor`, the smallest supertaxon that already had images. Then adjust.

- **Go broader** if the image also closely resembles the inferred ancestor of a larger taxon.
- **Go narrower** if it shows features that evolved after that taxon's ancestor.
- **Use none** if it does not closely resemble the ancestor of any taxon above the specific node. Do not choose a small supertaxon only to avoid leaving it empty. Most breeds of dog are like this: they are highly derived and easily distinguished from their immediate ancestors.

In a comparison with 60 recent images, 51 had a general node. The closest illustrated supertaxon was the choice made for 20 of those, and within one step of it for 39. When they differed, the choice was broader 22 times and narrower 9 times. These counts describe past choices and are not a reason to go broader or narrower. Treat the closest illustrated supertaxon as a starting point only.

Silhouettes are judged by outline. Relatives that differ only in color are alike here.

The general node must be an ancestor of the specific node. Changing the specific node clears the general node.
